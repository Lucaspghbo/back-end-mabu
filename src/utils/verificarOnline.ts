import { prisma } from "../lib/prisma";

export async function verificarOnline() {
  const usuariosOnline = await prisma.usuario.findMany({
    where: {
      isOnline: true
    },
    select: {
      id: true,
      lastOnline: true
    }
  });

  if (usuariosOnline.length === 0) {
    return;
  }

  const now = new Date();

  for (const usuario of usuariosOnline) {
    if (!usuario.lastOnline) {
      continue;
    }
    const lastOnline = usuario.lastOnline;
    const diff = now.getTime() - lastOnline.getTime();
    const diffMinutes = diff / (1000 * 60);

    if (diffMinutes > 7) {
      await prisma.usuario.update({
        where: {
          id: usuario.id
        },
        data: {
          isOnline: false
        }
      });
    }
  }

  return;
}
