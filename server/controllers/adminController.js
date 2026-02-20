import User from "../models/User.js";
import Post from "../models/Post.js";
import Connection from "../models/Connection.js";
import ConnectionRequest from "../models/ConnectionRequest.js";
import RecruiterRequest from "../models/RecruiterRequest.js";

const buildSearchFilter = (query) => {
  if (!query) return {};
  const regex = new RegExp(query, "i");
  return {
    $or: [
      { fname: regex },
      { mname: regex },
      { lname: regex },
      { email: regex },
      { role: regex }
    ]
  };
};

export const getUsers = async (req, res) => {
  try {
    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 10, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const filter = buildSearchFilter(query);

    const users = await User.find(filter)
      .select("fname mname lname email role profilePhoto roleText createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit + 1);

    const hasMore = users.length > limit;
    const items = hasMore ? users.slice(0, limit) : users;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("ADMIN GET USERS ERROR:", err);
    res.status(500).json({ message: "Failed to load users" });
  }
};

export const getUserCount = async (req, res) => {
  try {
    const count = await User.countDocuments();
    res.json({ total: count });
  } catch (err) {
    console.error("ADMIN USER COUNT ERROR:", err);
    res.status(500).json({ message: "Failed to load user count" });
  }
};

export const getUserByIdAdmin = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    console.error("ADMIN GET USER ERROR:", err);
    res.status(500).json({ message: "Failed to load user" });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!targetId)
      return res.status(400).json({ message: "User id required" });

    if (req.user.id === targetId) {
      return res.status(400).json({ message: "Cannot delete yourself" });
    }

    const user = await User.findById(targetId).select("_id");
    if (!user) return res.status(404).json({ message: "User not found" });

    await Promise.all([
      User.findByIdAndDelete(targetId),
      Post.deleteMany({ user: targetId }),
      ConnectionRequest.deleteMany({
        $or: [{ from: targetId }, { to: targetId }]
      }),
      RecruiterRequest.deleteMany({ userId: targetId }),
      Connection.deleteMany({
        $or: [{ userA: targetId }, { userB: targetId }]
      }),
      User.updateMany(
        { connections: targetId },
        { $pull: { connections: targetId } }
      )
    ]);

    res.json({ message: "User deleted" });
  } catch (err) {
    console.error("ADMIN DELETE USER ERROR:", err);
    res.status(500).json({ message: "Failed to delete user" });
  }
};
