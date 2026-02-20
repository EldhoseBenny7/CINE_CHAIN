import Company from "../models/Company.js";
import User from "../models/User.js";

const allowedCompanyTypes = [
  "Production",
  "Theater",
  "Service & Post-Production",
  "Distribution",
  "Marketing",
  "Regulatory & Industry Bodies",
  "Other"
];

const normalizeValue = (value) =>
  typeof value === "string" ? value.trim() : "";

const buildCompanySearchFilter = (query) => {
  if (!query) return null;
  const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(safeQuery, "i");
  return {
    $or: [
      { name: regex },
      { type: regex },
      { customType: regex },
      { description: regex },
      { location: regex }
    ]
  };
};

const getAdminEntry = (company, userId) =>
  (company.admins || []).find((admin) => {
    const adminId = admin.user?._id ?? admin.user;
    return adminId?.toString?.() === userId;
  });

const sanitizeCompanyResponse = (company, options = {}) => {
  const { includeAdmins = false, isFollowing = false, adminRole = null } =
    options;
  const data = company.toObject();
  delete data.followers;
  if (!includeAdmins) {
    delete data.admins;
  }
  return {
    ...data,
    isFollowing,
    isAdmin: Boolean(adminRole),
    adminRole
  };
};

export const createCompany = async (req, res) => {
  try {
    const userId = req.user.id;
    const name = normalizeValue(req.body?.name);
    const type = normalizeValue(req.body?.type);
    const customType = normalizeValue(req.body?.customType);
    const description = normalizeValue(req.body?.description);
    const location = normalizeValue(req.body?.location);
    const profileImage = normalizeValue(req.body?.profileImage);
    const admins = Array.isArray(req.body?.admins) ? req.body.admins : [];

    if (!name) {
      return res.status(400).json({ message: "Company name is required" });
    }

    if (!type || !allowedCompanyTypes.includes(type)) {
      return res.status(400).json({ message: "Invalid company type" });
    }

    if (type === "Other" && !customType) {
      return res
        .status(400)
        .json({ message: "Custom company type is required" });
    }

    if (!description) {
      return res
        .status(400)
        .json({ message: "Short description is required" });
    }

    if (!profileImage) {
      return res
        .status(400)
        .json({ message: "Company profile image is required" });
    }

    if (!location) {
      return res.status(400).json({ message: "Location is required" });
    }

    const creator = await User.findById(userId).select("connections");
    if (!creator) return res.status(404).json({ message: "User not found" });

    const connectionSet = new Set(
      (creator.connections || []).map((id) => id.toString())
    );

    const uniqueAdminIds = [
      ...new Set(admins.map((id) => id?.toString?.() || id).filter(Boolean))
    ].filter((id) => id !== userId);

    const invalidAdminIds = uniqueAdminIds.filter(
      (id) => !connectionSet.has(id)
    );

    if (invalidAdminIds.length > 0) {
      return res
        .status(400)
        .json({ message: "Admins must be from your connections" });
    }

    if (uniqueAdminIds.length > 0) {
      const existingAdmins = await User.find({
        _id: { $in: uniqueAdminIds }
      }).select("_id");
      if (existingAdmins.length !== uniqueAdminIds.length) {
        return res.status(400).json({ message: "Invalid admin selection" });
      }
    }

    const adminEntries = [
      { user: userId, role: "main" },
      ...uniqueAdminIds.map((id) => ({ user: id, role: "sub" }))
    ];

    const company = await Company.create({
      name,
      type,
      customType: type === "Other" ? customType : "",
      description,
      location,
      profileImage,
      admins: adminEntries,
      followers: [],
      followersCount: 0
    });

    res.status(201).json(company);
  } catch (err) {
    console.error("CREATE COMPANY ERROR:", err);
    res.status(500).json({ message: "Failed to create company" });
  }
};

export const getManagedCompanies = async (req, res) => {
  try {
    const userId = req.user.id;
    const companies = await Company.find({ "admins.user": userId })
      .sort({ createdAt: -1 })
      .select("name type customType profileImage location followersCount");
    res.json(companies);
  } catch (err) {
    console.error("GET MANAGED COMPANIES ERROR:", err);
    res.status(500).json({ message: "Failed to load companies" });
  }
};

export const searchCompanies = async (req, res) => {
  try {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (!query || query.length < 2) {
      return res.json({ items: [], hasMore: false });
    }

    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 8, 25)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);
    const filter = buildCompanySearchFilter(query);

    const companies = await Company.find(filter)
      .select(
        "name type customType profileImage location followersCount createdAt"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = companies.length > limit;
    const items = hasMore ? companies.slice(0, limit) : companies;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("COMPANY SEARCH ERROR:", err);
    res.status(500).json({ message: "Failed to search companies" });
  }
};

export const getCompanyById = async (req, res) => {
  try {
    const userId = req.user.id;
    const company = await Company.findById(req.params.id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    const isFollowing = (company.followers || []).some(
      (id) => id.toString() === userId
    );

    res.json(
      sanitizeCompanyResponse(company, {
        includeAdmins: Boolean(adminEntry),
        isFollowing,
        adminRole: adminEntry?.role || null
      })
    );
  } catch (err) {
    console.error("GET COMPANY ERROR:", err);
    res.status(500).json({ message: "Failed to load company" });
  }
};

export const updateCompany = async (req, res) => {
  try {
    const userId = req.user.id;
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    if (!adminEntry) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const updates = {};
    const name = normalizeValue(req.body?.name);
    const type = normalizeValue(req.body?.type);
    const customType = normalizeValue(req.body?.customType);
    const description = normalizeValue(req.body?.description);
    const location = normalizeValue(req.body?.location);
    const profileImage = req.body?.profileImage;

    if (req.body?.name !== undefined) {
      if (!name) {
        return res.status(400).json({ message: "Company name is required" });
      }
      updates.name = name;
    }

    if (req.body?.type !== undefined) {
      if (!type || !allowedCompanyTypes.includes(type)) {
        return res.status(400).json({ message: "Invalid company type" });
      }
      updates.type = type;
      if (type === "Other") {
        if (!customType) {
          return res
            .status(400)
            .json({ message: "Custom company type is required" });
        }
        updates.customType = customType;
      } else {
        updates.customType = "";
      }
    } else if (req.body?.customType !== undefined && company.type === "Other") {
      if (!customType) {
        return res
          .status(400)
          .json({ message: "Custom company type is required" });
      }
      updates.customType = customType;
    }

    if (req.body?.description !== undefined) {
      if (!description) {
        return res
          .status(400)
          .json({ message: "Short description is required" });
      }
      updates.description = description;
    }

    if (req.body?.location !== undefined) {
      if (!location) {
        return res.status(400).json({ message: "Location is required" });
      }
      updates.location = location;
    }

    if (profileImage !== undefined) {
      const normalizedImage = normalizeValue(profileImage);
      if (!normalizedImage) {
        return res
          .status(400)
          .json({ message: "Company profile image is required" });
      }
      updates.profileImage = normalizedImage;
    }

    Object.assign(company, updates);
    await company.save();

    const refreshed = await Company.findById(company._id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    const adminRole = getAdminEntry(refreshed, userId)?.role || null;
    const isFollowing = (refreshed.followers || []).some(
      (id) => id.toString() === userId
    );

    res.json(
      sanitizeCompanyResponse(refreshed, {
        includeAdmins: true,
        isFollowing,
        adminRole
      })
    );
  } catch (err) {
    console.error("UPDATE COMPANY ERROR:", err);
    res.status(500).json({ message: "Failed to update company" });
  }
};

export const toggleFollowCompany = async (req, res) => {
  try {
    const userId = req.user.id;
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const followerIds = (company.followers || []).map((id) => id.toString());
    const isFollowing = followerIds.includes(userId);

    if (isFollowing) {
      company.followers = company.followers.filter(
        (id) => id.toString() !== userId
      );
    } else {
      company.followers.push(userId);
    }

    company.followersCount = company.followers.length;
    await company.save();

    res.json({
      followersCount: company.followersCount,
      isFollowing: !isFollowing
    });
  } catch (err) {
    console.error("FOLLOW COMPANY ERROR:", err);
    res.status(500).json({ message: "Failed to update follow status" });
  }
};

export const getCompanyAdmins = async (req, res) => {
  try {
    const userId = req.user.id;
    const company = await Company.findById(req.params.id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    if (!adminEntry) {
      return res.status(403).json({ message: "Not authorized" });
    }

    res.json({ admins: company.admins, adminRole: adminEntry.role });
  } catch (err) {
    console.error("GET COMPANY ADMINS ERROR:", err);
    res.status(500).json({ message: "Failed to load admins" });
  }
};

export const addCompanyAdmin = async (req, res) => {
  try {
    const userId = req.user.id;
    const adminId = req.body?.adminId;
    if (!adminId) {
      return res.status(400).json({ message: "Admin id is required" });
    }

    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    if (!adminEntry || adminEntry.role !== "main") {
      return res.status(403).json({ message: "Main admin access required" });
    }

    const existing = getAdminEntry(company, adminId.toString());
    if (existing) {
      return res.status(409).json({ message: "User is already an admin" });
    }

    const currentUser = await User.findById(userId).select("connections");
    const connectionSet = new Set(
      (currentUser?.connections || []).map((id) => id.toString())
    );
    if (!connectionSet.has(adminId.toString())) {
      return res
        .status(400)
        .json({ message: "Admins must be from your connections" });
    }

    const exists = await User.findById(adminId).select("_id");
    if (!exists) return res.status(404).json({ message: "User not found" });

    company.admins.push({ user: adminId, role: "sub" });
    await company.save();

    const populated = await Company.findById(company._id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    res.json({ admins: populated.admins, adminRole: adminEntry.role });
  } catch (err) {
    console.error("ADD COMPANY ADMIN ERROR:", err);
    res.status(500).json({ message: "Failed to add admin" });
  }
};

export const removeCompanyAdmin = async (req, res) => {
  try {
    const userId = req.user.id;
    const { adminId } = req.params;

    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    if (!adminEntry || adminEntry.role !== "main") {
      return res.status(403).json({ message: "Main admin access required" });
    }

    const target = getAdminEntry(company, adminId);
    if (!target) {
      return res.status(404).json({ message: "Admin not found" });
    }

    if (target.role === "main") {
      return res
        .status(400)
        .json({ message: "Cannot remove the main admin" });
    }

    company.admins = company.admins.filter((admin) => {
      const adminUserId = admin.user?._id ?? admin.user;
      return adminUserId?.toString?.() !== adminId;
    });
    await company.save();

    const populated = await Company.findById(company._id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    res.json({ admins: populated.admins, adminRole: adminEntry.role });
  } catch (err) {
    console.error("REMOVE COMPANY ADMIN ERROR:", err);
    res.status(500).json({ message: "Failed to remove admin" });
  }
};

export const promoteCompanyAdmin = async (req, res) => {
  try {
    const userId = req.user.id;
    const { adminId } = req.params;

    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, userId);
    if (!adminEntry || adminEntry.role !== "main") {
      return res.status(403).json({ message: "Main admin access required" });
    }

    const target = getAdminEntry(company, adminId);
    if (!target) {
      return res.status(404).json({ message: "Admin not found" });
    }

    if (target.role === "main") {
      return res.status(400).json({ message: "Already main admin" });
    }

    company.admins = company.admins.map((admin) => {
      const adminUserId = admin.user?._id ?? admin.user;
      const adminData = admin.toObject ? admin.toObject() : { ...admin };
      if (adminUserId?.toString?.() === adminId) {
        return { ...adminData, role: "main" };
      }
      if (admin.role === "main") {
        return { ...adminData, role: "sub" };
      }
      return admin;
    });

    await company.save();

    const populated = await Company.findById(company._id).populate(
      "admins.user",
      "fname mname lname profilePhoto roleText"
    );

    const refreshedRole = getAdminEntry(populated, userId)?.role || "sub";
    res.json({ admins: populated.admins, adminRole: refreshedRole });
  } catch (err) {
    console.error("PROMOTE COMPANY ADMIN ERROR:", err);
    res.status(500).json({ message: "Failed to update admin role" });
  }
};
