import xss from 'xss';

export const sanitize = (value) => xss(normalize(value));

export const normalize = (value) => String(value ?? "").trim();

export const normalizeLookup = (value) => normalize(value).toLowerCase();

export const validateRequired = (body, fields) => {
  const missingField = fields.find((field) => !normalize(body?.[field]));

  return missingField ? `${missingField} is required.` : "";
};

export const validateSignup = (body = {}) => {
  const requiredError = validateRequired(body, ["username", "email", "password"]);

  if (requiredError) return requiredError;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalize(body.email))) {
    return "Enter a valid email address.";
  }
  if (String(body.password).length < 6) {
    return "Password must be at least 6 characters.";
  }

  return "";
};

export const validateLogin = (body = {}) => {
  return validateRequired(body, ["username", "password"]);
};
