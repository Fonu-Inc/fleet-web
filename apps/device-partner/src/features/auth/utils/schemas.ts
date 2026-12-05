import * as z from "zod";

/** Field fragments shared by the auth forms, so the copy stays identical across them. */
export const emailSchema = z.string().trim().email("Enter a valid email address.");
