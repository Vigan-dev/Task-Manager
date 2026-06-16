export const validateBody = (fields) => {
    return(req, res, next) => {
        const missing = fields.find(f => !req.body?.[f]);
        
        if (missing) {
            return res.status(400).json({ message: `${missing} is required` });
        }
        next();
    };
};