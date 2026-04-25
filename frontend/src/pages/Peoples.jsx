import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import axios from "axios";
import { motion, useAnimation } from "framer-motion";
import {
  FaHeart,
  FaTimes,
  FaBullseye,
  FaUsers,
  FaSpinner,
  FaRobot,
  FaCamera,
  FaUserPlus,
  FaCheck,
  FaUserFriends,
  FaSearch,
} from "react-icons/fa";
import { Toaster, toast } from "react-hot-toast";
import { API_URL, ML_URL } from "../config/api";


const Peoples = () => {
  const [allPeople, setAllPeople] = useState([]);
  const [filteredPeople, setFilteredPeople] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const controls = useAnimation();
  const [userId, setUserId] = useState("");
  const [userFriends, setUserFriends] = useState([]);
  const [aiMatchingResults, setAiMatchingResults] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiMatches, setShowAiMatches] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [currentPhoto, setCurrentPhoto] = useState("");
  const [sentRequests, setSentRequests] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [showPendingRequests, setShowPendingRequests] = useState(false);
  const [rejectedUsers, setRejectedUsers] = useState([]);
  const [rejectedAiMatches, setRejectedAiMatches] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (user) {
      const parsedUser = JSON.parse(user);
      setUserId(parsedUser._id);
      setUserFriends(
        parsedUser.friends?.map((friend) => friend.friend._id) || []
      );
      setSentRequests(parsedUser.sentRequests || []);
      loadPendingRequests(parsedUser._id);
    }
    getAllPeople();
  }, []);

  useEffect(() => {
    if (allPeople.length > 0 && userId) {
      const filtered = allPeople.filter((person) => {
        if (person._id === userId) return false;
        if (userFriends.includes(person._id)) return false;
        if (sentRequests.includes(person._id)) return false;
        if (person.friends?.some((f) => f.friend._id === userId)) return false;
        return true;
      });
      setFilteredPeople(filtered);
      setLoading(false);
    }
  }, [allPeople, userId, userFriends, sentRequests]);

  const getAllPeople = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get(`${API_URL}/api/user/all`);
      setAllPeople(data);
    } catch (error) {
      console.log(error);
      toast.error("Failed to fetch users");
      setLoading(false);
    }
  };

  const loadPendingRequests = async (userId) => {
    try {
      const response = await axios.get(
        `${API_URL}/api/user/friend-requests/${userId}`
      );
      setPendingRequests(response.data.requests);
    } catch (error) {
      console.error("Error loading requests:", error);
    }
  };

  const handleSendRequest = async (receiverId) => {
    try {
      await axios.post(`${API_URL}/api/user/friend-request/send`, {
        senderId: userId,
        receiverId: receiverId,
      });

      toast.success("Friend request sent!");
      setSentRequests([...sentRequests, receiverId]);
      if (showAiMatches) {
        setRejectedAiMatches([...rejectedAiMatches, receiverId]);
      } else {
        setRejectedUsers([...rejectedUsers, receiverId]);
      }

      await controls.start({
        x: "100%",
        opacity: 0,
        transition: { duration: 0.5 },
      });
      goToNext();
    } catch (error) {
      console.error("Error sending request:", error);
      toast.error(error.response?.data?.message || "Failed to send request");
    }
  };

  const handleAcceptRequest = async (requestId) => {
    try {
      await axios.post(`${API_URL}/api/user/friend-request/accept`, {
        userId: userId,
        requestId: requestId,
      });

      toast.success("Friend request accepted!");
      setPendingRequests(
        pendingRequests.filter((req) => req._id !== requestId)
      );
    } catch (error) {
      console.error("Error accepting request:", error);
      toast.error(error.response?.data?.message || "Failed to accept request");
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      await axios.post(`${API_URL}/api/user/friend-request/reject`, {
        userId: userId,
        requestId: requestId,
      });

      toast.success("Friend request rejected");
      setPendingRequests(
        pendingRequests.filter((req) => req._id !== requestId)
      );
    } catch (error) {
      console.error("Error rejecting request:", error);
      toast.error(error.response?.data?.message || "Failed to reject request");
    }
  };

  const handleSwipe = async (info, id) => {
    const threshold = 100;
    const velocity = info.velocity.x;

    if (velocity < -threshold) {
      if (showAiMatches) {
        setRejectedAiMatches([...rejectedAiMatches, id]);
      } else {
        setRejectedUsers([...rejectedUsers, id]);
      }
      await controls.start({
        x: "-100%",
        opacity: 0,
        transition: { duration: 0.5 },
      });
      goToNext();
    } else {
      controls.start({ x: 0, opacity: 1, transition: { duration: 0.5 } });
    }
  };

  const goToNext = () => {
    setTimeout(() => {
      const availablePeople = getAvailablePeople();
      setCurrentIndex((prevIndex) => {
        if (prevIndex + 1 >= availablePeople.length) return 0;
        return prevIndex + 1;
      });
      controls.start({ x: 0, opacity: 1 });
    }, 300);
  };

  const getAvailablePeople = () => {
    if (showAiMatches) {
      if (!aiMatchingResults?.similarUsers) return [];
      return aiMatchingResults.similarUsers.filter(
        (user) => !rejectedAiMatches.includes(user._id)
      );
    }

    // Apply search filter if search query exists
    let peopleToShow = filteredPeople.filter(
      (user) => !rejectedUsers.includes(user._id)
    );

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      peopleToShow = peopleToShow.filter(
        (user) => user.location && user.location.toLowerCase().includes(query)
      );
    }

    return peopleToShow;
  };

  const handleRejectUser = (userId) => {
    if (showAiMatches) {
      setRejectedAiMatches([...rejectedAiMatches, userId]);
    } else {
      setRejectedUsers([...rejectedUsers, userId]);
    }
    controls.start({
      x: "-100%",
      opacity: 0,
      transition: { duration: 0.5 },
    });
    setTimeout(() => {
      const availablePeople = getAvailablePeople();
      setCurrentIndex((prev) => {
        if (prev + 1 >= availablePeople.length) return 0;
        return prev + 1;
      });
      controls.start({ x: 0, opacity: 1 });
    }, 300);
  };

  const handleAiMatching = async () => {
    try {
      setAiLoading(true);
      const user = JSON.parse(localStorage.getItem("user"));

      const requestData = {
        logged_in_user: {
          username: user.name || user.anonymousName,
          role: user.goals?.join(", ") || "No goals specified",
        },
        users_list: filteredPeople.map((person) => ({
          username: person.name || person.anonymousName,
          role: person.goals?.join(", ") || "No goals specified",
          id: person._id,
        })),
        similarity_threshold: 0.7,
        max_results: 10,
      };

      const response = await axios.post(
        `${ML_URL}/api/find-similar-users`,
        requestData
      );

      if (
        !response.data.similar_users ||
        response.data.similar_users.length === 0
      ) {
        toast.error("No users match with your goals. Try adding more goals.");
        setAiLoading(false);
        return;
      }

      const similarUsers = response.data.similar_users
        .map((similarUser) => {
          return allPeople.find(
            (user) => (user.name || user.anonymousName) === similarUser.username
          );
        })
        .filter(Boolean);

      setAiMatchingResults({
        ...response.data,
        similarUsers: similarUsers,
      });

      setShowAiMatches(true);
      setCurrentIndex(0);
      setRejectedAiMatches([]);
      setSearchQuery(""); // Clear search when switching to AI matches
      setIsSearching(false);
      toast.success(`Found ${similarUsers.length} matches!`);
    } catch (error) {
      console.error("AI matching error:", error);
      toast.error("Failed to perform AI matching");
    } finally {
      setAiLoading(false);
    }
  };

  const getCurrentPerson = () => {
    const availablePeople = getAvailablePeople();
    if (availablePeople.length === 0) return null;
    return availablePeople[currentIndex % availablePeople.length];
  };

  const currentPerson = getCurrentPerson();

  const getAvatarColor = (name) => {
    const colors = [
      "bg-gradient-to-r from-purple-400 to-pink-500",
      "bg-gradient-to-r from-blue-400 to-teal-400",
      "bg-gradient-to-r from-orange-400 to-red-500",
      "bg-gradient-to-r from-green-400 to-blue-500",
      "bg-gradient-to-r from-yellow-400 to-orange-500",
    ];
    const hash = name
      .split("")
      .reduce((acc, char) => char.charCodeAt(0) + acc, 0);
    return colors[hash % colors.length];
  };

  const openPhotoModal = (photoUrl) => {
    setCurrentPhoto(photoUrl);
    setShowPhotoModal(true);
  };

  const closePhotoModal = () => {
    setShowPhotoModal(false);
    setCurrentPhoto("");
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setIsSearching(e.target.value.trim() !== "");
    setCurrentIndex(0); // Reset to first result when searching
  };

  const clearSearch = () => {
    setSearchQuery("");
    setIsSearching(false);
  };

  if (loading) {
    return (
      <>
        <Header />
        <div className="min-h-screen bg-gradient-to-br from-purple-100 to-blue-100 flex flex-col items-center justify-center p-4">
          <FaSpinner className="animate-spin text-5xl text-purple-800" />
          <p className="mt-4 text-purple-800">Loading users...</p>
        </div>
      </>
    );
  }

  return (
    <>
      <Toaster position="top-center" reverseOrder={false} />
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-purple-100 to-blue-100 flex flex-col items-center p-4">
        <div className="w-full max-w-md flex justify-between items-center mb-4">
          <button
            onClick={handleAiMatching}
            disabled={aiLoading || filteredPeople.length === 0}
            className={`flex items-center px-3 py-2 rounded-full text-white font-medium ${
              aiLoading || filteredPeople.length === 0
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-purple-600 hover:bg-purple-700"
            }`}
          >
            <FaRobot className="mr-2" />
            {aiLoading ? "Finding matches..." : "AI Match"}
          </button>
          <h1 className="text-3xl font-bold text-purple-800">
            {showAiMatches ? "AI Matches" : "Discover People"}
          </h1>
          <button
            onClick={() => setShowPendingRequests(!showPendingRequests)}
            className={`p-2 rounded-full ${
              pendingRequests.length > 0
                ? "bg-purple-600 text-white"
                : "bg-gray-200 text-gray-600"
            }`}
            title="Pending requests"
          >
            <FaUserFriends />
            {pendingRequests.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {pendingRequests.length}
              </span>
            )}
          </button>
        </div>

        {!showPendingRequests && !showAiMatches && (
          <div className="w-full max-w-md mb-4 relative">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by location..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full p-3 pl-10 pr-10 rounded-full border border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <FaSearch className="absolute left-3 top-3.5 text-gray-400" />
              {searchQuery && (
                <button
                  onClick={clearSearch}
                  className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                >
                  <FaTimes />
                </button>
              )}
            </div>
            {isSearching && (
              <div className="absolute top-full left-0 right-0 bg-white mt-1 rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
                {getAvailablePeople().length > 0 ? (
                  getAvailablePeople().map((user) => (
                    <div
                      key={user._id}
                      className="p-3 hover:bg-purple-50 cursor-pointer flex items-center"
                      onClick={() => {
                        // Find the index of this user in filteredPeople
                        const index = filteredPeople.findIndex(
                          (u) => u._id === user._id
                        );
                        if (index !== -1) {
                          setCurrentIndex(index);
                          setSearchQuery("");
                          setIsSearching(false);
                        }
                      }}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${getAvatarColor(
                          user.name || user.anonymousName
                        )} mr-3`}
                      >
                        {user.picture ? (
                          <img
                            src={user.picture}
                            alt=""
                            className="w-full h-full object-cover rounded-full"
                          />
                        ) : (
                          <span className="text-white text-xs font-bold">
                            {(user.name || user.anonymousName)
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-medium">
                          { user.anonymousName}
                        </p>
                        <p className="text-xs text-gray-500">{user.location}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-3 text-gray-500 text-center">
                    No users found in this location
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {showPendingRequests ? (
          <div className="w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-purple-800">
                Pending Requests ({pendingRequests.length})
              </h2>
              <button
                onClick={() => setShowPendingRequests(false)}
                className="text-purple-600 hover:text-purple-800"
              >
                Back to Discover
              </button>
            </div>

            {pendingRequests.length > 0 ? (
              <div className="space-y-3">
                {pendingRequests.map((request) => (
                  <div
                    key={request._id}
                    className="bg-white p-4 rounded-xl shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center ${getAvatarColor(
                            request.from.name
                          )} mr-3`}
                        >
                          {request.from.picture ? (
                            <img
                              src={request.from.picture}
                              alt=""
                              className="w-full h-full object-cover rounded-full"
                            />
                          ) : (
                            <span className="text-white font-bold">
                              {request.from.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="font-semibold">{request.from.name}</h3>
                          <p className="text-sm text-gray-500">
                            Sent{" "}
                            {new Date(request.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleAcceptRequest(request._id)}
                          className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600"
                          title="Accept"
                        >
                          <FaCheck />
                        </button>
                        <button
                          onClick={() => handleRejectRequest(request._id)}
                          className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600"
                          title="Reject"
                        >
                          <FaTimes />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white p-6 rounded-xl shadow-md text-center">
                <FaUsers className="mx-auto text-4xl text-gray-400 mb-3" />
                <p className="text-gray-600">No pending friend requests</p>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="relative w-full max-w-md h-96 mb-8">
              {currentPerson ? (
                <motion.div
                  key={currentPerson._id}
                  drag="x"
                  onDragEnd={(e, info) => handleSwipe(info, currentPerson._id)}
                  animate={controls}
                  initial={{ x: 0, opacity: 1 }}
                  className="absolute w-full h-[550px] bg-white rounded-3xl shadow-xl overflow-hidden"
                >
                  <div
                    className={`h-3/4 relative flex items-center justify-center ${getAvatarColor(
                      currentPerson.name || currentPerson.anonymousName
                    )}`}
                  >
                    {currentPerson.picture ? (
                      <>
                        <img
                          src={currentPerson.picture}
                          alt={currentPerson.anonymousName}
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => openPhotoModal(currentPerson.picture)}
                          className="absolute bottom-4 right-4 bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70 transition-all z-50"
                          title="View profile photo"
                        >
                          <FaCamera size={20} />
                        </button>
                      </>
                    ) : (
                      <div className="text-white text-4xl font-bold">
                        {( currentPerson.anonymousName)
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="absolute bottom-24 left-4 right-4 p-4 bg-white bg-opacity-90 rounded-xl shadow-sm">
                    <div className="flex justify-between items-center mb-2">
                      <h2 className="text-2xl font-bold text-gray-800">
                        { currentPerson.anonymousName}
                      </h2>
                      {showAiMatches && aiMatchingResults && (
                        <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded">
                          {(
                            aiMatchingResults.similar_users.find(
                              (u) =>
                                u.username ===
                                (currentPerson.name ||
                                  currentPerson.anonymousName)
                            )?.similarity_score * 100
                          ).toFixed(0)}
                          % match
                        </span>
                      )}
                    </div>

                    <div className="mb-2">
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">Location:</span>{" "}
                        {currentPerson.location}
                      </p>
                    </div>

                    {currentPerson.goals && currentPerson.goals.length > 0 && (
                      <div className="mt-3">
                        <div className="flex items-center text-purple-600 mb-1">
                          <FaBullseye className="mr-2" />
                          <span className="font-semibold">Goals</span>
                        </div>
                        <ul className="list-disc list-inside text-gray-700">
                          {currentPerson.goals.map((goal, index) => (
                            <li key={index} className="text-sm">
                              {goal}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {showAiMatches && aiMatchingResults && (
                      <div className="bg-purple-50 p-3 rounded">
                        <div className="flex items-center text-purple-700 mb-1">
                          <FaRobot className="mr-2" />
                          <span className="font-semibold">
                            Why we matched you
                          </span>
                        </div>
                        <ul className="list-disc list-inside text-gray-700 text-sm">
                          {aiMatchingResults.similar_users
                            .find(
                              (u) =>
                                u.username ===
                                (currentPerson.name ||
                                  currentPerson.anonymousName)
                            )
                            ?.similarity_reasons.slice(0, 2)
                            .map((reason, i) => (
                              <li key={i}>{reason}</li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-8">
                    <button
                      onClick={() => handleRejectUser(currentPerson._id)}
                      className="w-14 h-14 rounded-full bg-white shadow-lg flex items-center justify-center text-red-500 hover:bg-red-50"
                    >
                      <FaTimes size={24} />
                    </button>

                    {sentRequests.includes(currentPerson._id) ? (
                      <button
                        className="w-14 h-14 rounded-full bg-white shadow-lg flex items-center justify-center text-gray-400 cursor-default"
                        title="Request sent"
                      >
                        <FaCheck size={24} />
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          await handleSendRequest(currentPerson._id);
                        }}
                        className="w-14 h-14 rounded-full bg-white shadow-lg flex items-center justify-center text-purple-500 hover:bg-purple-50"
                        title="Send friend request"
                      >
                        <FaUserPlus size={24} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="absolute w-full h-full bg-white rounded-3xl shadow-xl flex items-center justify-center">
                  <div className="text-center p-6">
                    <FaUsers className="mx-auto text-4xl text-gray-400 mb-4" />
                    <h3 className="text-xl font-semibold text-gray-700">
                      {showAiMatches
                        ? "No matches found"
                        : isSearching
                        ? "No users found in this location"
                        : "No more people to show"}
                    </h3>
                    <p className="text-gray-500 mt-2">
                      {showAiMatches
                        ? "Try adjusting your goals or check back later."
                        : isSearching
                        ? "Try a different location or check back later."
                        : "You've seen everyone! Check back later for new connections."}
                    </p>
                    {showAiMatches && (
                      <button
                        onClick={() => {
                          setShowAiMatches(false);
                          setCurrentIndex(0);
                          setRejectedAiMatches([]);
                        }}
                        className="mt-4 px-4 py-2 bg-purple-600 text-white rounded-full hover:bg-purple-700"
                      >
                        Show All People
                      </button>
                    )}
                    {isSearching && (
                      <button
                        onClick={clearSearch}
                        className="mt-4 px-4 py-2 bg-purple-600 text-white rounded-full hover:bg-purple-700"
                      >
                        Clear Search
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {getAvailablePeople().length > 0 && (
              <div className="text-gray-600 text-sm mb-8">
                Swipe left to pass or tap the button to send friend request
              </div>
            )}
          </>
        )}

        {showPhotoModal && (
          <div className="fixed inset-0 backdrop-blur-lg bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="relative max-w-2xl w-full max-h-[90vh]">
              <button
                onClick={closePhotoModal}
                className="absolute -top-10 right-0 text-white hover:text-gray-300"
              >
                <FaTimes size={24} />
              </button>
              <img
                src={currentPhoto}
                alt="Profile"
                className="w-full h-full max-h-[80vh] object-contain rounded-lg"
              />
              <div className="mt-2 text-center text-white">
                <button
                  onClick={closePhotoModal}
                  className="px-4 py-2 bg-purple-600 rounded-lg hover:bg-purple-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Peoples;
