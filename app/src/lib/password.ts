/** Same rule as registration: 8+ chars with upper, lower and a digit. */
export function passwordProblem(password: string): string | null {
  if (
    password.length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password)
  )
    return "Use at least 8 characters with uppercase, lowercase, and a number.";
  return null;
}
