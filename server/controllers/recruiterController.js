import RecruiterRequest from "../models/RecruiterRequest.js";
import User from "../models/User.js";
import { isValidUrl } from "../utils/validators.js";

const buildRecruiterRequestFilter = (query, status) => {
  const filter = {};
  if (status) filter.status = status;
  if (!query) return filter;
  const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(safeQuery, "i");
  filter.$or = [
    { userName: regex },
    { userEmail: regex },
    { reason: regex }
  ];
  return filter;
};

const getFullName = (user) => {
  if (!user) return "";
  return `${user.fname || ""} ${user.mname ? `${user.mname} ` : ""}${
    user.lname || ""
  }`.trim();
};

export const createRecruiterRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const reason = typeof req.body?.reason === "string" ? req.body.reason : "";
    const professionalLink =
      typeof req.body?.professionalLink === "string"
        ? req.body.professionalLink
        : "";
    const experience =
      typeof req.body?.experience === "string" ? req.body.experience : "";

    if (!reason.trim()) {
      return res.status(400).json({ message: "Reason is required" });
    }

    if (!professionalLink.trim()) {
      return res
        .status(400)
        .json({ message: "Professional link is required" });
    }

    if (!isValidUrl(professionalLink.trim())) {
      return res.status(400).json({ message: "Invalid professional link" });
    }

    const user = await User.findById(userId).select(
      "fname mname lname email role"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.role === "recruiter") {
      return res
        .status(409)
        .json({ message: "User already has recruiter access" });
    }

    const existingPending = await RecruiterRequest.findOne({
      userId,
      status: "Pending"
    });

    if (existingPending) {
      return res
        .status(409)
        .json({ message: "Recruiter request already pending" });
    }

    const request = await RecruiterRequest.create({
      userId,
      userName: getFullName(user),
      userEmail: user.email,
      reason: reason.trim(),
      professionalLink: professionalLink.trim(),
      experience: experience.trim(),
      status: "Pending"
    });

    res.status(201).json(request);
  } catch (err) {
    console.error("CREATE RECRUITER REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to submit recruiter request" });
  }
};

export const getMyRecruiterRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const request = await RecruiterRequest.findOne({ userId }).sort({
      createdAt: -1
    });
    res.json(request || null);
  } catch (err) {
    console.error("GET RECRUITER REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to load recruiter request" });
  }
};

export const getRecruiterRequests = async (req, res) => {
  try {
    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 10, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const filter = buildRecruiterRequestFilter(query, status);

    const requests = await RecruiterRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = requests.length > limit;
    const items = hasMore ? requests.slice(0, limit) : requests;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("ADMIN GET RECRUITER REQUESTS ERROR:", err);
    res.status(500).json({ message: "Failed to load recruiter requests" });
  }
};

export const acceptRecruiterRequest = async (req, res) => {
  try {
    const request = await RecruiterRequest.findById(req.params.id);
    if (!request)
      return res.status(404).json({ message: "Request not found" });

    if (request.status !== "Pending") {
      return res
        .status(400)
        .json({ message: "Only pending requests can be accepted" });
    }

    const user = await User.findById(request.userId).select("role");
    if (!user) return res.status(404).json({ message: "User not found" });

    request.status = "Accepted";
    request.adminMessage = "";
    await request.save();

    if (user.role !== "recruiter") {
      user.role = "recruiter";
      await user.save();
    }

    res.json(request);
  } catch (err) {
    console.error("ACCEPT RECRUITER REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to accept recruiter request" });
  }
};

export const rejectRecruiterRequest = async (req, res) => {
  try {
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!reason) {
      return res.status(400).json({ message: "Rejection reason is required" });
    }

    const request = await RecruiterRequest.findById(req.params.id);
    if (!request)
      return res.status(404).json({ message: "Request not found" });

    if (request.status !== "Pending") {
      return res
        .status(400)
        .json({ message: "Only pending requests can be rejected" });
    }

    request.status = "Rejected";
    request.adminMessage = reason;
    await request.save();

    res.json(request);
  } catch (err) {
    console.error("REJECT RECRUITER REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to reject recruiter request" });
  }
};

export const getRecruiters = async (req, res) => {
  try {
    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 10, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);

    const recruiters = await User.find({ role: "recruiter" })
      .select("fname mname lname email createdAt profilePhoto")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = recruiters.length > limit;
    const items = hasMore ? recruiters.slice(0, limit) : recruiters;

    const recruiterIds = items.map((user) => user._id);
    const requests = await RecruiterRequest.find({
      userId: { $in: recruiterIds },
      status: "Accepted"
    }).sort({ updatedAt: -1 });

    const requestMap = new Map();
    requests.forEach((request) => {
      const key = request.userId?.toString?.() || request.userId;
      if (!requestMap.has(key)) {
        requestMap.set(key, request);
      }
    });

    const payload = items.map((user) => {
      const key = user._id?.toString?.() || user._id;
      const request = requestMap.get(key);
      return {
        user,
        professionalLink: request?.professionalLink || "",
        joinedAt: request?.updatedAt || user.createdAt,
        requestId: request?._id || null
      };
    });

    res.json({ items: payload, hasMore });
  } catch (err) {
    console.error("ADMIN GET RECRUITERS ERROR:", err);
    res.status(500).json({ message: "Failed to load recruiters" });
  }
};

export const removeRecruiter = async (req, res) => {
  try {
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!reason) {
      return res.status(400).json({ message: "Removal reason is required" });
    }

    const userId = req.params.id;
    if (!userId) {
      return res.status(400).json({ message: "Recruiter id required" });
    }

    const user = await User.findById(userId).select(
      "role fname mname lname email"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.role !== "recruiter") {
      return res
        .status(400)
        .json({ message: "User is not a recruiter" });
    }

    const request = await RecruiterRequest.findOne({ userId }).sort({
      createdAt: -1
    });

    if (!request) {
      return res
        .status(404)
        .json({ message: "Recruiter request not found" });
    }

    user.role = "user";
    await user.save();

    request.status = "Removed";
    request.adminMessage = reason;
    await request.save();

    res.json({ message: "Recruiter removed", request });
  } catch (err) {
    console.error("REMOVE RECRUITER ERROR:", err);
    res.status(500).json({ message: "Failed to remove recruiter" });
  }
};
