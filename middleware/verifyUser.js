// Allows all authenticated users (user, agent, superadmin)
const verifyUser = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      message: "Authentication required" 
    });
  }
  next();
};

export default verifyUser;
