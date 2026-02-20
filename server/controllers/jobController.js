import Job from "../models/Job.js";
import JobApplication from "../models/JobApplication.js";
import Company from "../models/Company.js";

const normalizeValue = (value) =>
  typeof value === "string" ? value.trim() : "";

const parseSkills = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item)).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/,|\n/)
      .map((item) => normalizeValue(item))
      .filter(Boolean);
  }
  return [];
};

const isValidSalary = (value) => {
  const text = normalizeValue(value);
  if (!text) return false;
  const match = text.match(/^(\d+(?:\.\d+)?)(\s*-\s*(\d+(?:\.\d+)?))?$/);
  if (!match) return false;
  if (match[3] && parseFloat(match[3]) < parseFloat(match[1])) return false;
  return true;
};

const parseLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
};

const normalizeMode = (value) => {
  const text = normalizeValue(value).toLowerCase();
  if (!text) return "Online";
  if (text === "online") return "Online";
  if (text === "on-site" || text === "onsite") return "On-site";
  if (text === "hybrid") return "Hybrid";
  return "Other";
};

const normalizeStatus = (value) => {
  const text = normalizeValue(value).toLowerCase();
  if (text === "open") return "Open";
  if (text === "closed") return "Closed";
  return "";
};

const getAdminEntry = (company, userId) =>
  (company.admins || []).find((admin) => {
    const adminId = admin.user?._id ?? admin.user;
    return adminId?.toString?.() === userId;
  });

const isCompanyAdmin = (company, userId) => Boolean(getAdminEntry(company, userId));

const buildPagination = (query) => {
  const limit = Math.max(
    1,
    Math.min(Number.parseInt(query.limit, 10) || 10, 50)
  );
  const skip = Math.max(Number.parseInt(query.skip, 10) || 0, 0);
  return { limit, skip };
};

const parseExperienceValue = (value) => {
  if (!value) return 0;
  const match = `${value}`.match(/(\d+(\.\d+)?)/);
  if (!match) return 0;
  return Number.parseFloat(match[1]) || 0;
};

export const createJob = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Admins cannot post jobs" });
    }

    const userId = req.user.id;
    const companyId = normalizeValue(req.body?.companyId);
    const title = normalizeValue(req.body?.title);
    const description = normalizeValue(req.body?.description);
    const experience = normalizeValue(req.body?.experience);
    const salary = normalizeValue(req.body?.salary);
    const benefits = normalizeValue(req.body?.benefits);
    const mode = normalizeMode(req.body?.mode);
    const location = normalizeValue(req.body?.location);
    const applicationLimit = parseLimit(req.body?.applicationLimit);
    const clientRequestId = normalizeValue(req.body?.clientRequestId) || null;
    const skills = Array.from(new Set(parseSkills(req.body?.skills)));

    if (!companyId) {
      return res.status(400).json({ message: "Company is required" });
    }

    if (!title) {
      return res.status(400).json({ message: "Job title is required" });
    }

    if (!description) {
      return res
        .status(400)
        .json({ message: "Job description is required" });
    }

    if (!skills.length) {
      return res
        .status(400)
        .json({ message: "At least one skill is required" });
    }

    if (!experience) {
      return res
        .status(400)
        .json({ message: "Experience is required" });
    }

    if (!salary || !isValidSalary(salary)) {
      return res.status(400).json({
        message: "Salary must be a numeric value or a range (e.g., 5000-8000)"
      });
    }

    if (!applicationLimit) {
      return res
        .status(400)
        .json({ message: "Application limit must be a positive number" });
    }

    const company = await Company.findById(companyId).select(
      "admins name"
    );
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }

    if (!isCompanyAdmin(company, userId)) {
      return res.status(403).json({ message: "Not authorized to post for this company" });
    }

    if (clientRequestId) {
      const existing = await Job.findOne({
        recruiterId: userId,
        clientRequestId,
        isDeleted: false
      });
      if (existing) {
        return res.json(existing);
      }
    }

    const duplicateWindow = new Date(Date.now() - 5 * 60 * 1000);
    const recentDuplicate = await Job.findOne({
      recruiterId: userId,
      companyId,
      title,
      description,
      isDeleted: false,
      createdAt: { $gte: duplicateWindow }
    });
    if (recentDuplicate) {
      return res.json(recentDuplicate);
    }

    const job = await Job.create({
      companyId,
      recruiterId: userId,
      title,
      description,
      skills,
      experience,
      salary,
      benefits,
      mode,
      location,
      applicationLimit,
      clientRequestId
    });

    res.status(201).json(job);
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.clientRequestId) {
      const fallback = await Job.findOne({
        recruiterId: req.user.id,
        clientRequestId: normalizeValue(req.body?.clientRequestId),
        isDeleted: false
      });
      if (fallback) return res.json(fallback);
    }
    console.error("CREATE JOB ERROR:", err);
    res.status(500).json({ message: "Failed to create job" });
  }
};

export const getJobs = async (req, res) => {
  try {
    const { limit, skip } = buildPagination(req.query);
    const status = normalizeStatus(req.query?.status);
    const companyId = normalizeValue(req.query?.companyId);
    const filter = { isDeleted: false };

    if (status) {
      filter.status = status;
    } else {
      filter.status = "Open";
    }

    if (companyId) {
      filter.companyId = companyId;
    }

    const jobs = await Job.find(filter)
      .populate("companyId", "name profileImage location")
      .populate("recruiterId", "fname mname lname profilePhoto roleText")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean();

    const hasMore = jobs.length > limit;
    const items = hasMore ? jobs.slice(0, limit) : jobs;

    let appliedMap = new Map();
    if (req.user?.id && items.length) {
      const jobIds = items.map((job) => job._id);
      const applications = await JobApplication.find({
        jobId: { $in: jobIds },
        userId: req.user.id
      }).select("jobId status");

      appliedMap = applications.reduce((acc, application) => {
        acc.set(application.jobId.toString(), application.status);
        return acc;
      }, new Map());
    }

    const payload = items.map((job) => {
      const appliedStatus = appliedMap.get(job._id.toString());
      return {
        ...job,
        hasApplied: Boolean(appliedStatus),
        applicationStatus: appliedStatus || null
      };
    });

    res.json({ items: payload, hasMore });
  } catch (err) {
    console.error("GET JOBS ERROR:", err);
    res.status(500).json({ message: "Failed to load jobs" });
  }
};

export const getJobById = async (req, res) => {
  try {
    const job = await Job.findOne({
      _id: req.params.id,
      isDeleted: false
    })
      .populate("companyId", "name profileImage location")
      .populate("recruiterId", "fname mname lname profilePhoto roleText");

    if (!job) return res.status(404).json({ message: "Job not found" });

    let applicationStatus = null;
    let hasApplied = false;
    if (req.user?.id) {
      const application = await JobApplication.findOne({
        jobId: job._id,
        userId: req.user.id
      }).select("status");
      applicationStatus = application?.status || null;
      hasApplied = Boolean(applicationStatus);
    }

    let canManage = false;
    let isCompanyAdminUser = false;
    if (req.user?.id) {
      const company = await Company.findById(job.companyId).select("admins");
      if (company) {
        isCompanyAdminUser = isCompanyAdmin(company, req.user.id);
      }
      canManage =
        req.user.role !== "admin" &&
        (job.recruiterId?.toString() === req.user.id || isCompanyAdminUser);
    }

    res.json({
      job,
      hasApplied,
      applicationStatus,
      canManage,
      isCompanyAdmin: isCompanyAdminUser
    });
  } catch (err) {
    console.error("GET JOB ERROR:", err);
    res.status(500).json({ message: "Failed to load job" });
  }
};

export const getRecruiterJobs = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Admins cannot view posted jobs" });
    }

    const { limit, skip } = buildPagination(req.query);
    const jobs = await Job.find({
      recruiterId: req.user.id,
      isDeleted: false
    })
      .populate("companyId", "name profileImage location")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean();

    const hasMore = jobs.length > limit;
    const items = hasMore ? jobs.slice(0, limit) : jobs;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("GET RECRUITER JOBS ERROR:", err);
    res.status(500).json({ message: "Failed to load posted jobs" });
  }
};

export const updateJobStatus = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Admins cannot update jobs" });
    }

    const status = normalizeStatus(req.body?.status);
    if (!["Open", "Closed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const job = await Job.findOne({
      _id: req.params.id,
      isDeleted: false
    });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const company = await Company.findById(job.companyId).select("admins");
    const canManage =
      job.recruiterId?.toString() === req.user.id ||
      (company && isCompanyAdmin(company, req.user.id));

    if (!canManage) {
      return res.status(403).json({ message: "Not authorized" });
    }

    job.status = status;
    await job.save();

    res.json(job);
  } catch (err) {
    console.error("UPDATE JOB STATUS ERROR:", err);
    res.status(500).json({ message: "Failed to update job status" });
  }
};

export const deleteJob = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Admins cannot delete jobs" });
    }

    const job = await Job.findOne({
      _id: req.params.id,
      isDeleted: false
    });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const company = await Company.findById(job.companyId).select("admins");
    const canManage =
      job.recruiterId?.toString() === req.user.id ||
      (company && isCompanyAdmin(company, req.user.id));

    if (!canManage) {
      return res.status(403).json({ message: "Not authorized" });
    }

    job.isDeleted = true;
    job.deletedAt = new Date();
    job.status = "Closed";
    await job.save();

    res.json({ message: "Job removed" });
  } catch (err) {
    console.error("DELETE JOB ERROR:", err);
    res.status(500).json({ message: "Failed to remove job" });
  }
};

export const applyToJob = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Admins cannot apply" });
    }

    const job = await Job.findOne({
      _id: req.params.id,
      isDeleted: false
    });

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    if (job.status === "Closed") {
      return res.status(400).json({ message: "Job is closed" });
    }

    if (job.applicationCount >= job.applicationLimit) {
      job.status = "Closed";
      await job.save();
      return res
        .status(400)
        .json({ message: "Application limit reached" });
    }

    if (job.recruiterId?.toString() === req.user.id) {
      return res
        .status(403)
        .json({ message: "Recruiters cannot apply to their own jobs" });
    }

    const company = await Company.findById(job.companyId)
      .select("admins");
    if (company && isCompanyAdmin(company, req.user.id)) {
      return res
        .status(403)
        .json({ message: "Company admins cannot apply to their own jobs" });
    }

    const existing = await JobApplication.findOne({
      jobId: job._id,
      userId: req.user.id
    });
    if (existing) {
      return res.status(409).json({ message: "Already applied" });
    }

    const interest = normalizeValue(req.body?.interest);
    const experience = normalizeValue(req.body?.experience);
    const skills = Array.from(new Set(parseSkills(req.body?.skills)));

    if (!interest) {
      return res
        .status(400)
        .json({ message: "Interest note is required" });
    }

    if (!experience) {
      return res
        .status(400)
        .json({ message: "Experience summary is required" });
    }

    const application = await JobApplication.create({
      jobId: job._id,
      userId: req.user.id,
      interest,
      experience,
      skills
    });

    job.applicationCount += 1;
    if (job.applicationCount >= job.applicationLimit) {
      job.status = "Closed";
    }
    await job.save();

    res.status(201).json(application);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: "Already applied" });
    }
    console.error("APPLY JOB ERROR:", err);
    res.status(500).json({ message: "Failed to apply for job" });
  }
};

export const getJobApplicants = async (req, res) => {
  try {
    const job = await Job.findOne({
      _id: req.params.id,
      isDeleted: false
    })
      .populate("companyId", "name profileImage location")
      .populate("recruiterId", "fname mname lname profilePhoto roleText");

    if (!job) return res.status(404).json({ message: "Job not found" });

    const company = await Company.findById(job.companyId).select("admins");
    const canManage =
      job.recruiterId?.toString() === req.user.id ||
      (company && isCompanyAdmin(company, req.user.id));

    const isReadOnlyAdmin = req.user.role === "admin";
    if (!canManage && !isReadOnlyAdmin) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const { limit, skip } = buildPagination(req.query);
    const sort = normalizeValue(req.query?.sort) || "date";

    const applications = await JobApplication.find({ jobId: job._id })
      .populate("userId", "fname mname lname profilePhoto roleText createdAt")
      .lean();

    const withScores = applications.map((application) => {
      const applicantSkills = Array.isArray(application.skills)
        ? application.skills.map((skill) => `${skill}`.toLowerCase())
        : [];
      const jobSkills = Array.isArray(job.skills)
        ? job.skills.map((skill) => `${skill}`.toLowerCase())
        : [];

      const matchScore = applicantSkills.reduce(
        (acc, skill) => (jobSkills.includes(skill) ? acc + 1 : acc),
        0
      );

      return {
        ...application,
        matchScore,
        experienceScore: parseExperienceValue(application.experience),
        appliedAt: application.createdAt
      };
    });

    const sorted = [...withScores].sort((a, b) => {
      if (sort === "skills") {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      }
      if (sort === "experience") {
        if (b.experienceScore !== a.experienceScore) {
          return b.experienceScore - a.experienceScore;
        }
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const sliced = sorted.slice(skip, skip + limit);
    const hasMore = skip + limit < sorted.length;

    res.json({
      job,
      items: sliced,
      hasMore,
      total: sorted.length,
      readOnly: isReadOnlyAdmin
    });
  } catch (err) {
    console.error("GET JOB APPLICANTS ERROR:", err);
    res.status(500).json({ message: "Failed to load applicants" });
  }
};

export const updateApplicationStatus = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res
        .status(403)
        .json({ message: "Admins cannot update application status" });
    }

    const status = normalizeValue(req.body?.status);
    if (!["Shortlisted", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const application = await JobApplication.findById(req.params.id);
    if (!application)
      return res.status(404).json({ message: "Application not found" });

    const job = await Job.findOne({
      _id: application.jobId,
      isDeleted: false
    });
    if (!job) return res.status(404).json({ message: "Job not found" });

    const company = await Company.findById(job.companyId).select("admins");
    const canManage =
      job.recruiterId?.toString() === req.user.id ||
      (company && isCompanyAdmin(company, req.user.id));

    if (!canManage) {
      return res.status(403).json({ message: "Not authorized" });
    }

    application.status = status;
    await application.save();

    const populated = await JobApplication.findById(application._id).populate(
      "userId",
      "fname mname lname profilePhoto roleText createdAt"
    );

    res.json(populated);
  } catch (err) {
    console.error("UPDATE APPLICATION STATUS ERROR:", err);
    res.status(500).json({ message: "Failed to update application status" });
  }
};

export const getMyApplications = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res
        .status(403)
        .json({ message: "Admins cannot view applications" });
    }

    const { limit, skip } = buildPagination(req.query);
    const applications = await JobApplication.find({
      userId: req.user.id
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1)
      .populate({
        path: "jobId",
        select:
          "title companyId status applicationCount applicationLimit recruiterId createdAt",
        populate: {
          path: "companyId",
          select: "name profileImage location"
        }
      })
      .lean();

    const hasMore = applications.length > limit;
    const items = hasMore ? applications.slice(0, limit) : applications;

    const filtered = items.filter((item) => item.jobId);

    res.json({ items: filtered, hasMore });
  } catch (err) {
    console.error("GET MY APPLICATIONS ERROR:", err);
    res.status(500).json({ message: "Failed to load applications" });
  }
};
