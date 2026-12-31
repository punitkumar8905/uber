const userModel = require('../models/user.model');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const blackListTokenModel = require('../models/blacklistToken.model');
const blacklistTokenModel = require('../models/blacklistToken.model');
const captainModel = require('../models/captain.model');


module.exports.authUser = async (req, res, next) => {
    const token = req.cookies.token || req.headers.authorization?.split(' ') [ 1 ];

    if(!token) {
        return res.status(401).json({ message: 'unauthorized, no token provided' });
    }

    const isBlacklisted  = await blackListTokenModel.findOne({token: token});

    if (isBlacklisted) {
        return res.status(401).json({ message: 'unauthorized, token is blacklisted' });
    }

    try{

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findOne({ _id: decoded._id, deletedAt: { $exists: false } })

        // FIX: a captain token verifies, but it is not a user. Don't continue with req.user = null.
        if (!user) {
            return res.status(401).json({ message: 'unauthorized, invalid token' });
        }
        if (user.accountStatus === 'blocked') {
            return res.status(403).json({ message: 'Account blocked' });
        }

        req.user = user;

        return next();

    }catch (err){
        return res.status(401).json({ message: 'unauthorized, invalid token' });
    }
}



module.exports.authCaptain = async( req, res, next ) => {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[ 1 ];

    if(!token){
        return res.status(401).json({ message:'Unauthorized, no token provided'});
    }

    const isBlacklisted = await blacklistTokenModel.findOne({ token:token });

    if(isBlacklisted){
        return res.status(401).json({ message:'unauthorized, token is blacklisted '})
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const captain = await captainModel.findOne({ _id: decoded._id, deletedAt: { $exists: false } })

        // FIX: a user token verifies, but it is not a captain. Don't continue with req.captain = null.
        if (!captain) {
            return res.status(401).json({ message: 'Unauthorized, invalid token' });
        }

        req.captain = captain;

        return next();

    } catch (error) {
        return res.status(401).json({ message:'Unauthorized, invalid token' });
    }
}