import User from "../models/User.js";
import Connection from "../models/Connection.js";
import ConnectionRequest from "../models/ConnectionRequest.js";

const buildUserSearchFilter = (query) => {
  if (!query) return null;
  const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(safeQuery, "i");
  return {
    $or: [
      { fname: regex },
      { mname: regex },
      { lname: regex },
      { roleText: regex },
      { bio: regex },
      { email: regex }
    ]
  };
};

export const getCurrentUser = async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");

  if (!user)
    return res.status(404).json({ message: "User not found" });

  res.json(user);
};

/* ================= UPDATE PROFILE ================= */
export const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      fname,
      mname,
      lname,
      email,
      roleText,
      bio,
      profilePhoto,
      phone,
      website,
      location
    } = req.body;
    const updates = {};

    if (fname !== undefined) updates.fname = fname;
    if (mname !== undefined) updates.mname = mname;
    if (lname !== undefined) updates.lname = lname;
    if (email !== undefined) updates.email = email;
    if (roleText !== undefined) updates.roleText = roleText;
    if (bio !== undefined) updates.bio = bio;
    if (profilePhoto !== undefined) updates.profilePhoto = profilePhoto;
    if (phone !== undefined) updates.phone = phone;
    if (website !== undefined) updates.website = website;
    if (location !== undefined) updates.location = location;

    if (Object.keys(updates).length === 0) {
      const user = await User.findById(userId).select("-password");
      return res.json(user);
    }

    const user = await User.findByIdAndUpdate(userId, updates, {
      new: true,
      runValidators: true
    }).select("-password");

    res.json(user);
  } catch (err) {
    console.error("PROFILE UPDATE ERROR:", err);
    if (err?.code === 11000 && err?.keyPattern?.email) {
      return res.status(409).json({ message: "Email already in use" });
    }
    res.status(500).json({ message: "Profile update failed" });
  }
};

export const getSuggestions = async (req, res) => {
  try {
    const userId = req.user.id;
    const currentUser = await User.findById(userId).select("connections");

    if (!currentUser)
      return res.status(404).json({ message: "User not found" });

    const pendingRequests = await ConnectionRequest.find({
      $or: [{ from: userId, status: "pending" }, { to: userId, status: "pending" }]
    }).select("from to");
    const pendingIds = pendingRequests.reduce((acc, request) => {
      const fromId = request.from?.toString?.();
      const toId = request.to?.toString?.();
      if (fromId && fromId !== userId) acc.add(fromId);
      if (toId && toId !== userId) acc.add(toId);
      return acc;
    }, new Set());

    const excludedIds = [
      userId,
      ...(currentUser.connections || []),
      ...Array.from(pendingIds)
    ];
    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 10, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);

    const suggestions = await User.find({ _id: { $nin: excludedIds } })
      .select("fname mname lname profilePhoto roleText")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = suggestions.length > limit;
    const items = hasMore ? suggestions.slice(0, limit) : suggestions;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("SUGGESTIONS ERROR:", err);
    res.status(500).json({ message: "Failed to load suggestions" });
  }
};

export const searchUsers = async (req, res) => {
  try {
    const userId = req.user.id;
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (!query || query.length < 2) {
      return res.json({ items: [], hasMore: false });
    }

    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 8, 25)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);
    const filter = buildUserSearchFilter(query);

    const users = await User.find({
      ...filter,
      _id: { $ne: userId },
      role: { $ne: "admin" }
    })
      .select("fname mname lname profilePhoto roleText createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = users.length > limit;
    const items = hasMore ? users.slice(0, limit) : users;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("USER SEARCH ERROR:", err);
    res.status(500).json({ message: "Failed to search users" });
  }
};

export const requestConnection = async (req, res) => {
  try {
    const userId = req.user.id;
    const targetId = req.params.id;

    if (!targetId)
      return res.status(400).json({ message: "Target user required" });

    if (userId === targetId)
      return res.status(400).json({ message: "Cannot connect to yourself" });

    const [currentUser, targetUser] = await Promise.all([
      User.findById(userId).select("connections"),
      User.findById(targetId).select("_id")
    ]);

    if (!currentUser || !targetUser)
      return res.status(404).json({ message: "User not found" });

    const alreadyConnected = (currentUser.connections || []).some(
      (id) => id.toString() === targetId
    );

    if (alreadyConnected) {
      return res.status(409).json({ message: "Already connected" });
    }

    const existingRequest = await ConnectionRequest.findOne({
      $or: [
        { from: userId, to: targetId },
        { from: targetId, to: userId }
      ]
    }).sort({ createdAt: -1 });

    if (existingRequest && existingRequest.status === "pending") {
      return res.status(409).json({ message: "Connection request pending" });
    }

    if (existingRequest && existingRequest.status === "accepted") {
      return res.status(409).json({ message: "Already connected" });
    }

    if (existingRequest && existingRequest.status === "rejected") {
      existingRequest.from = userId;
      existingRequest.to = targetId;
      existingRequest.status = "pending";
      await existingRequest.save();
      return res.json(existingRequest);
    }

    const request = await ConnectionRequest.create({
      from: userId,
      to: targetId
    });

    res.status(201).json(request);
  } catch (err) {
    console.error("REQUEST CONNECTION ERROR:", err);
    res.status(500).json({ message: "Failed to request connection" });
  }
};

export const getConnections = async (req, res) => {
  try {
    const userId = req.user.id;
    const currentUser = await User.findById(userId).select("connections");

    if (!currentUser)
      return res.status(404).json({ message: "User not found" });

    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 20, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);

    const connections = await User.find({
      _id: { $in: currentUser.connections || [] }
    })
      .select("fname mname lname profilePhoto roleText")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = connections.length > limit;
    const items = hasMore ? connections.slice(0, limit) : connections;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("GET CONNECTIONS ERROR:", err);
    res.status(500).json({ message: "Failed to load connections" });
  }
};

export const getConnectionRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    const [incoming, outgoing] = await Promise.all([
      ConnectionRequest.find({ to: userId })
        .sort({ createdAt: -1 })
        .populate("from", "fname mname lname profilePhoto roleText"),
      ConnectionRequest.find({ from: userId })
        .sort({ createdAt: -1 })
        .populate("to", "fname mname lname profilePhoto roleText")
    ]);

    res.json({ incoming, outgoing });
  } catch (err) {
    console.error("GET CONNECTION REQUESTS ERROR:", err);
    res.status(500).json({ message: "Failed to load connection requests" });
  }
};

export const acceptConnectionRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const request = await ConnectionRequest.findById(req.params.id);

    if (!request)
      return res.status(404).json({ message: "Request not found" });

    if (request.to.toString() !== userId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if (request.status === "accepted") {
      const populated = await request.populate(
        "from",
        "fname mname lname profilePhoto roleText"
      );
      return res.json(populated);
    }

    if (request.status === "rejected") {
      return res.status(400).json({ message: "Request already rejected" });
    }

    request.status = "accepted";
    await request.save();

    await Promise.all([
      User.findByIdAndUpdate(userId, {
        $addToSet: { connections: request.from }
      }),
      User.findByIdAndUpdate(request.from, {
        $addToSet: { connections: userId }
      })
    ]);

    const [userA, userB] = [userId, request.from.toString()].sort();
    await Connection.findOneAndUpdate(
      { userA, userB },
      { $setOnInsert: { userA, userB } },
      { upsert: true, new: true }
    );

    const populated = await request.populate(
      "from",
      "fname mname lname profilePhoto roleText"
    );
    res.json(populated);
  } catch (err) {
    console.error("ACCEPT CONNECTION REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to accept request" });
  }
};

export const rejectConnectionRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const request = await ConnectionRequest.findById(req.params.id);

    if (!request)
      return res.status(404).json({ message: "Request not found" });

    if (request.to.toString() !== userId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if (request.status === "rejected") {
      const populated = await request.populate(
        "from",
        "fname mname lname profilePhoto roleText"
      );
      return res.json(populated);
    }

    if (request.status === "accepted") {
      return res.status(400).json({ message: "Request already accepted" });
    }

    request.status = "rejected";
    await request.save();

    const populated = await request.populate(
      "from",
      "fname mname lname profilePhoto roleText"
    );
    res.json(populated);
  } catch (err) {
    console.error("REJECT CONNECTION REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to reject request" });
  }
};

export const cancelConnectionRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const request = await ConnectionRequest.findById(req.params.id);

    if (!request)
      return res.status(404).json({ message: "Request not found" });

    if (request.from.toString() !== userId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({ message: "Cannot cancel this request" });
    }

    await request.deleteOne();
    res.json({ message: "Connection request cancelled" });
  } catch (err) {
    console.error("CANCEL CONNECTION REQUEST ERROR:", err);
    res.status(500).json({ message: "Failed to cancel request" });
  }
};

export const removeConnection = async (req, res) => {
  try {
    const userId = req.user.id;
    const targetId = req.params.id;

    if (!targetId)
      return res.status(400).json({ message: "Target user required" });

    if (userId === targetId)
      return res.status(400).json({ message: "Cannot remove yourself" });

    const [currentUser, targetUser] = await Promise.all([
      User.findById(userId).select("connections"),
      User.findById(targetId).select("_id")
    ]);

    if (!currentUser || !targetUser)
      return res.status(404).json({ message: "User not found" });

    const isConnected = (currentUser.connections || []).some(
      (id) => id.toString() === targetId
    );

    if (!isConnected) {
      return res.status(409).json({ message: "Not connected" });
    }

    await Promise.all([
      User.findByIdAndUpdate(userId, { $pull: { connections: targetId } }),
      User.findByIdAndUpdate(targetId, { $pull: { connections: userId } }),
      Connection.findOneAndDelete({
        userA: [userId, targetId].sort()[0],
        userB: [userId, targetId].sort()[1]
      }),
      ConnectionRequest.deleteMany({
        $or: [
          { from: userId, to: targetId },
          { from: targetId, to: userId }
        ]
      })
    ]);

    res.json({ message: "Connection removed" });
  } catch (err) {
    console.error("REMOVE CONNECTION ERROR:", err);
    res.status(500).json({ message: "Failed to remove connection" });
  }
};

export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    console.error("GET USER BY ID ERROR:", err);
    res.status(500).json({ message: "Failed to load user" });
  }
};
