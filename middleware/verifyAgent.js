const verifyAgent = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      message: "Authentication required" 
    });
  }

  if (!["superadmin", "agent"].includes(req.user.role)) {
    return res.status(403).json({ 
      message: "Agent or Super Admin access required" 
    });
  }
  
  next();
};

export default verifyAgent;
