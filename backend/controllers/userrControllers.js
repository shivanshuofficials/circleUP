const User = require("../models/User");
const jwt = require("jsonwebtoken");
const JWT_SECRET = "abcdefghijklmnopqrstuvw";

// Helper function to determine display name
const getDisplayName = (user, viewerId) => {
  if (!viewerId) return user.anonymousName;

  const friendEntry = user.friends.find((f) => f.friend.equals(viewerId));
  return friendEntry?.showName ? user.name : user.anonymousName;
};

// Signup - Modified to require anonymousName
exports.signup = async (req, res) => {
  try {
    const { name, email, password, anonymousName , picture , location } = req.body;

    if (!anonymousName) {
      return res.status(400).json({ message: "Anonymous name is required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const newUser = new User({
      name,
      email,
      password,
      anonymousName,
      picture,
      location,
    });
    await newUser.save();

    const token = jwt.sign({ id: newUser._id, role: "User" }, JWT_SECRET, {
      expiresIn: "7d",
    });

    res.status(201).json({
      message: "Signup successful",
      user: { ...newUser.toObject(), password: undefined },
      token,
      success: true,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Signup failed", error });
  }
};

// Login - Unchanged
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user || user.password !== password) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ id: user._id, role: "User" }, JWT_SECRET, {
      expiresIn: "1d",
    });

    res.status(200).json({
      message: "Login successful",
      user: { ...user.toObject(), password: undefined },
      token,
      success: true,
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed", error });
  }
};

// Get all users - Modified to show appropriate names
exports.getAllUsers = async (req, res) => {
  try {
    const requestingUserId = req.user?.id;

    // First find the requesting user to get their friends list
    const requestingUser = await User.findById(requestingUserId).populate(
      "friends.friend"
    );

    // Get list of friend IDs to exclude
    const friendIds =
      requestingUser?.friends?.map((f) => f.friend._id.toString()) || [];

    // Find all users excluding the requesting user and their friends
    const users = await User.find({
      _id: {
        $ne: requestingUserId,
        $nin: friendIds,
      },
    }).populate("friends.friend");

    const usersWithDisplayNames = users.map((user) => ({
      ...user.toObject(),
      displayName: getDisplayName(user, requestingUserId),
      password: undefined,
    }));

    res.status(200).json(usersWithDisplayNames);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching users", error });
  }
};

exports.removeFriend = async (req, res) => {
  try {
    const { userId, friendId } = req.body;

    // Validate input
    if (!userId || !friendId) {
      return res.status(400).json({
        success: false,
        message: "Both userId and friendId are required",
      });
    }

    // Remove friend from user's friends list
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $pull: { friends: { friend: friendId } }},
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Remove user from friend's friends list (reciprocal removal)
    await User.findByIdAndUpdate(
      friendId,
      { $pull: { friends: { friend: userId } }});

    res.status(200).json({
      success: true,
      message: "Friend removed successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error removing friend:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Controller to delete user account
exports.deleteAccount = async (req, res) => {
  try {
    const { userId } = req.body;

    // Validate input
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "userId is required",
      });
    }

    // First remove this user from all friends' lists
    await User.updateMany(
      { "friends.friend": userId },
      { $pull: { friends: { friend: userId } } }
    );

    // Then delete the user
    const deletedUser = await User.findByIdAndDelete(userId);

    if (!deletedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Account deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting account:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get single user by ID - Modified to show appropriate name
exports.getSingleUser = async (req, res) => {
  try {
    const { id } = req.body;
    
    const user = await User.findById(id).populate("friends.friend");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }


    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: "Error fetching user", error });
  }
};

// Toggle name visibility for a friend


// Add friend - Modified to initialize with showName: false
// exports.addFriend = async (req, res) => {
//   try {
//     const { userId, id } = req.body;

//     if (userId === id) {
//       return res
//         .status(400)
//         .json({ message: "You cannot add yourself as a friend" });
//     }

//     const user = await User.findById(userId);
//     const secondUser = await User.findById(id);

//     if (!user || !secondUser) {
//       return res.status(404).json({ message: "One or both users not found" });
//     }

//     // Check if already friends
//     const alreadyFriend = user.friends.some((f) => f.friend.equals(id));
//     if (alreadyFriend) {
//       return res.status(400).json({ message: "Users are already friends" });
//     }

//     // Add each other with showName defaulting to false
//     user.friends.push({ friend: id, showName: false });
//     secondUser.friends.push({ friend: userId, showName: false });

//     await user.save();
//     await secondUser.save();

//     return res.status(200).json({
//       success: true,
//       message: "Friend added successfully",
//     });
//   } catch (error) {
//     res.status(500).json({ message: "Failed to add friend", error });
//   }
// };

exports.rejectFriendRequest = async (req, res) => {
  try {
    const { userId, requestId } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find the request
    const request = user.friendRequests.id(requestId);
    if (!request) {
      return res.status(404).json({ message: "Friend request not found" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({ message: "Request is not pending" });
    }

    // Update request status to rejected
    request.status = "rejected";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Friend request rejected successfully",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to reject friend request", error });
  }
};


exports.acceptFriendRequest = async (req, res) => {
  try {
    const { userId, requestId } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find the request
    const request = user.friendRequests.id(requestId);
    if (!request) {
      return res.status(404).json({ message: "Friend request not found" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({ message: "Request is not pending" });
    }

    // Update request status
    request.status = "accepted";

    // Add each other as friends
    const requester = await User.findById(request.from);
    if (!requester) {
      return res.status(404).json({ message: "Requester not found" });
    }

    user.friends.push({ friend: request.from, showName: false });
    requester.friends.push({ friend: userId, showName: false });

    await user.save();
    await requester.save();

    return res.status(200).json({
      success: true,
      message: "Friend request accepted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to accept friend request", error });
  }
};

exports.sendFriendRequest = async (req, res) => {
  try {
    const { senderId, receiverId } = req.body;

    if (senderId === receiverId) {
      return res
        .status(400)
        .json({ message: "You cannot send a friend request to yourself" });
    }

    const sender = await User.findById(senderId);
    const receiver = await User.findById(receiverId);

    if (!sender || !receiver) {
      return res.status(404).json({ message: "One or both users not found" });
    }

    // Check if request already exists
    const existingRequest = receiver.friendRequests.find(
      (req) => req.from.equals(senderId) && req.status === "pending"
    );

    if (existingRequest) {
      return res.status(400).json({ message: "Friend request already sent" });
    }

    // Check if already friends
    const alreadyFriends = sender.friends.some((f) =>
      f.friend.equals(receiverId)
    );
    if (alreadyFriends) {
      return res.status(400).json({ message: "Users are already friends" });
    }

    // Add friend request to receiver
    receiver.friendRequests.push({
      from: senderId,
      status: "pending",
    });

    await receiver.save();

    return res.status(200).json({
      success: true,
      message: "Friend request sent successfully",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to send friend request", error });
  }
};

exports.getFriendRequests = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId)
      .populate("friendRequests.from", "name picture anonymousName")
      .select("friendRequests");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Filter only pending requests if needed
    const pendingRequests = user.friendRequests.filter(
      (req) => req.status === "pending"
    );

    return res.status(200).json({
      success: true,
      requests: pendingRequests,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to get friend requests", error });
  }
};

// The goal-related functions remain unchanged
exports.addGoal = async (req, res) => {
  try {
    const { userId, goal } = req.body;
    const user = await User.findByIdAndUpdate(
      userId,
      { $push: { goals: goal } },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "Goal added successfully", user });
  } catch (error) {
    res.status(500).json({ message: "Failed to add goal", error });
  }
};

exports.deleteGoal = async (req, res) => {
  try {
    const { userId, goal } = req.body;
    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { goals: goal } },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "Goal removed successfully", user });
  } catch (error) {
    res.status(500).json({ message: "Failed to remove goal", error });
  }
};

exports.updateGoal = async (req, res) => {
  try {
    const { userId, oldGoal, newGoal } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    const goalIndex = user.goals.indexOf(oldGoal);
    if (goalIndex === -1)
      return res.status(400).json({ message: "Old goal not found" });
    user.goals[goalIndex] = newGoal;
    await user.save();
    res.status(200).json({ message: "Goal updated successfully", user });
  } catch (error) {
    res.status(500).json({ message: "Failed to update goal", error });
  }
};

// In your user controller
exports.toggleNameVisibility = async (req, res) => {
  try {
    const { userId, friendId, value } = req.body;

    const [currentUser, friendUser] = await Promise.all([
      User.findById(userId),
      User.findById(friendId),
    ]);

    if (!currentUser || !friendUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const currentUserFriendEntry = currentUser.friends.find(
      (f) => f.friend.toString() === friendId
    );
    const friendUserEntry = friendUser.friends.find(
      (f) => f.friend.toString() === userId
    );

    if (!currentUserFriendEntry || !friendUserEntry) {
      return res.status(404).json({ message: "Friend relationship not found" });
    }

    // Update the user's preference
    currentUserFriendEntry.wantsToShowName = value;

    // Check if both have agreed to show names
    const bothAgreed =
      currentUserFriendEntry.wantsToShowName && friendUserEntry.wantsToShowName;

    // Only update visibility if both agreed
    if (bothAgreed) {
      currentUserFriendEntry.showName = true;
      friendUserEntry.showName = true;
      currentUserFriendEntry.showButton = false;
      friendUserEntry.showButton = false;
    }

    await Promise.all([currentUser.save(), friendUser.save()]);

    return res.status(200).json({
      success: true,
      message: bothAgreed
        ? "Names are now visible to each other"
        : "Request sent. Names will be visible when both agree",
      showName: bothAgreed,
      showButton: !bothAgreed,
      requiresMutualConsent: !bothAgreed,
    });
  } catch (error) {
    console.error("Error in toggleNameVisibility:", error);
    res.status(500).json({
      message: "Failed to update name visibility",
      error: error.message,
    });
  }
};

