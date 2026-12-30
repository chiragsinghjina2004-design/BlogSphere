import { apiRequest } from "./apiClient";

export async function submitContactMessage({ name, email, subject, message }) {
  const response = await apiRequest("/contact", {
    method: "POST",
    body: JSON.stringify({ name, email, subject, message }),
  });

  return {
    message:
      response?.message ||
      "Your message has been received. Thank you for reaching out.",
    contactMessage: response?.data?.contactMessage || null,
  };
}
