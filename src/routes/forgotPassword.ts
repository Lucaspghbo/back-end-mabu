import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  forgotPassword,
  forgotValidatePassword
} from "../controllers/forgotPassword";

export async function forgotPasswordRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/forgot-password",
    {
      schema: {
        summary: "Forgot Password",
        tags: ["Forgot Password"],
        body: z.object({
          email: z
            .string()
            .email()
            .transform((val) => val.toLowerCase())
        }),
        response: {
          200: z.object({
            message: z.string()
          }),
          400: z.object({
            message: z.string()
          })
        }
      }
    },
    forgotPassword
  );

  app.withTypeProvider<ZodTypeProvider>().post(
    "/forgot-validate-password",
    {
      schema: {
        summary: "Forgot Validate Password",
        tags: ["Forgot Password"],
        body: z.object({
          email: z
            .string()
            .email()
            .transform((val) => val.toLowerCase()),
          code: z.string(),
          password: z.string().min(6)
        }),
        response: {
          200: z.object({
            message: z.string()
          }),
          400: z.object({
            message: z.string()
          })
        }
      }
    },
    forgotValidatePassword
  );
}
