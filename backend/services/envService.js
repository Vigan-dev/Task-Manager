export const validateEnv = () => {
    const required = ["PORT", "CLIENT_ORIGIN"];
    const missing = required.filter((key) => !process.env[key]);

    if (missing.length) {
        throw new Error(`Missing required environment variables: ${missing.join(", ")}`);     
    }
};