import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { isStrongPassword, isValidEmail } from "../utils/validators.js";

const generateToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "30d"
  });

export const registerUser = async (req, res) => {
  try {
    const { fname, mname, lname, email, password, phone } = req.body;

    if (!fname || !lname || !email || !password)
      return res.status(400).json({ message: "Required fields missing" });

    if (!isValidEmail(email))
      return res.status(400).json({ message: "Invalid email" });

    if (!isStrongPassword(password))
      return res.status(400).json({
        message: "Password must contain uppercase, lowercase, number & symbol"
      });

    const exists = await User.findOne({ email });
    if (exists)
      return res.status(409).json({ message: "Email already exists" });

    const user = await User.create({
      fname,
      mname,
      lname,
      email,
      password,
      phone,
      role: "user"
    });

    res.status(201).json({
      token: generateToken(user),
      user,
      message: "Registration successful"
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "All fields required" });

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ message: "Invalid credentials" });

    res.json({
      token: generateToken(user),
      user: {
        _id: user._id,
        fname: user.fname,
        mname: user.mname,
        lname: user.lname,
        email: user.email,
        role: user.role,
        profilePhoto: user.profilePhoto,
        bio: user.bio,
        roleText: user.roleText,
        connections: user.connections
      },
      message: "Login successful"
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getUserProfile = async (req, res) => {
  const user =  await User.findById(req.user.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};

export const logoutUser = async (req, res) => {
  res.json({ message: "Logged out" });
};
