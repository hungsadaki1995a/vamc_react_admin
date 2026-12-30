/** Same rule as the server: 8 to 72 characters with a letter, a digit and a special character. */
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d\s]).{8,72}$/;
