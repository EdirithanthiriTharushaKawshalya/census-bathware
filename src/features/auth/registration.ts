import { z } from "zod";

export const registrationSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  shop_name: z.string().trim().min(2).max(200),
  phone: z.string().trim().min(5).max(40),
  address: z.string().trim().min(5).max(1000),
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
});
export const registrationMessage =
  "Registration complete. A Census administrator will contact you to review your application. You can sign in after your account is approved.";
