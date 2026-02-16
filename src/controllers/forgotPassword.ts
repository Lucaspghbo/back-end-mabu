import { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma";
import { getTransporter, sendEmailWithRetry } from "../services/nodeMailer";
import { generateNumericCode } from "../utils/generateCode";
import bcrypt from "bcrypt";

export const enviarEmail = async ({
  email,
  code,
  name
}: {
  email: string;
  code: string;
  name: string;
}) => {
  try {
    await sendEmailWithRetry({
      from: process.env.SMTP_EMAIL,
      to: email,
      subject: "Código de recuperação da senha",
      text: `Olá ${name} sua chave secreta é: ${code}, validade de 3 horas.`
    });

    console.log(`Chave secreta 2FA enviada para ${email}: ${code}`);
  } catch (error) {
    console.error("Erro ao enviar email de recuperação:", error);
    // Não re-throw o erro para não quebrar o fluxo principal
  }
};

export async function forgotPassword(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { email } = request.body as { email: string };

  const code = generateNumericCode();

  const dataAtual = new Date();
  dataAtual.setHours(dataAtual.getHours() + 3);

  const user = await prisma.usuario.findUnique({
    where: {
      email
    },
    select: {
      id: true,
      email: true,
      nome: true
    }
  });

  if (!user) {
    return reply.status(400).send({ error: "User not found" });
  }

  const updateCode = await prisma.forgotPassword.upsert({
    where: {
      usuarioId: user.id
    },
    update: {
      token: code,
      expireAt: dataAtual
    },
    create: {
      usuarioId: user.id,
      token: code,
      expireAt: dataAtual
    }
  });

  if (!updateCode) {
    return reply.status(400).send({ message: "Code not created" });
  }

  try {
    const emailBody = `<p>Olá ${user.nome}, sua chave secreta é: ${code} com validade de 3 horas.</p>`;

    await sendEmailWithRetry({
      from: {
        name: "Mabu Thermas Grand Resort",
        address: process.env.SMTP_EMAIL || "noreply@mabu.com"
      },
      to: user.email,
      subject: "Recuperação de Senha",
      html: emailBody
    });

    // Enviar email adicional como backup
    enviarEmail({ email: email, code: code, name: user.nome || "" });

    return { message: "Email sent" };
  } catch (error: any) {
    console.error("Erro crítico no envio de email:", error);

    // Mesmo que o email falhe, não quebramos o servidor
    // O código foi salvo no banco, então o usuário pode tentar novamente
    return reply.status(200).send({
      message:
        "Código de recuperação gerado. Verifique seu email ou tente novamente em alguns minutos.",
      warning: "Pode haver um atraso no recebimento do email"
    });
  }
}

export async function forgotValidatePassword(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { email, code, password } = request.body as {
    email: string;
    code: string;
    password: string;
  };

  const dataAtual = new Date();
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.usuario.findUnique({
    where: {
      email
    },
    select: {
      id: true,
      email: true
    }
  });

  if (!user) {
    return reply.status(400).send({ error: "User not found" });
  }

  const searchCode = await prisma.forgotPassword.findFirst({
    where: {
      usuarioId: user.id,
      token: code,
      expireAt: {
        gte: dataAtual
      }
    }
  });

  if (!searchCode) {
    return reply.status(400).send({ error: "Code is invalid" });
  }

  const updatePassword = await prisma.usuario.update({
    where: {
      id: user.id
    },
    data: {
      password: hashedPassword
    }
  });

  if (!updatePassword) {
    return reply.status(400).send({ error: "Password not updated" });
  }

  return reply.status(200).send({ message: "Password updated" });
}
