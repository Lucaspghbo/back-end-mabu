import { FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";

export const autenticarToken = async (
  request: FastifyRequest,
  reply: FastifyReply
) => {
  try {
    const token = request.headers["authorization"];

    if (!token) {
      return reply.status(401).send({ message: "Token não fornecido." });
    }

    const chaveSecreta = process.env.JWT_SECRET;
    if (!chaveSecreta) {
      throw new Error("Secret key not found");
    }

    const dadosDecodificados = await new Promise((resolve, reject) => {
      jwt.verify(token, chaveSecreta, (erro: any, decoded: any) => {
        if (erro) {
          return reject(erro);
        }
        resolve(decoded);
      });
    });

    (request as any).usuario = dadosDecodificados;
  } catch (error) {
    return reply
      .status(401)
      .send({ message: "Token inválido ou erro ao verificar." });
  }
};
