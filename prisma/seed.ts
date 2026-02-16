import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  // Hash da senha
  const hashedPassword = await bcrypt.hash("12345678", 6);

  // Criar usuário de teste
  const usuario = await prisma.usuario.upsert({
    where: { email: "teste@hotmail.com" },
    update: {},
    create: {
      email: "teste@hotmail.com",
      password: hashedPassword,
      nome: "Usuário Teste",
      hotel: "TODOS",
      isAdmin: true // Definindo como admin para ter acesso completo
    }
  });

  console.log("Usuário seed criado:", usuario);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
