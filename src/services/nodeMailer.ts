import { prisma } from "../lib/prisma";
import { Hotel } from "@prisma/client";

const nodemailer = require("nodemailer");

export async function getTransporter(hotel?: Hotel) {
  try {
    let searchEmailConfig;

    if (hotel) {
      // Se um hotel específico foi fornecido, busca a configuração para esse hotel
      searchEmailConfig = await prisma.configuracaoEmail.findFirst({
        where: {
          hotel: hotel
        },
        select: {
          email: true,
          host: true,
          port: true,
          nome: true,
          senha: true
        }
      });
    } else {
      // Comportamento padrão: busca a primeira configuração disponível
      searchEmailConfig = await prisma.configuracaoEmail.findFirst({
        select: {
          email: true,
          host: true,
          port: true,
          nome: true,
          senha: true
        }
      });
    }

    if (!searchEmailConfig) {
      throw new Error(
        `Configuração de e-mail não encontrada${
          hotel ? ` para o hotel ${hotel}` : ""
        }`
      );
    }

    const transporter = nodemailer.createTransport({
      host: searchEmailConfig.host,
      port: searchEmailConfig.port,
      secure: searchEmailConfig.port === 465, // true para 465, false para outras portas
      auth: {
        user: searchEmailConfig.email,
        pass: searchEmailConfig.senha
      },
      // Configurações de timeout para evitar travamentos
      connectionTimeout: 60000, // 60 segundos
      greetingTimeout: 30000, // 30 segundos
      socketTimeout: 60000, // 60 segundos
      // Configurações de retry
      maxConnections: 5,
      maxMessages: 100,
      // Configurações de segurança
      tls: {
        rejectUnauthorized: false // Para desenvolvimento, em produção deve ser true
      }
    });

    // Verificar conexão antes de retornar
    await new Promise((resolve, reject) => {
      transporter.verify((error: any, success: any) => {
        if (error) {
          console.error("Erro na verificação da conexão SMTP:", error);
          reject(new Error(`Falha na conexão SMTP: ${error.message}`));
        } else {
          console.log("Conexão SMTP verificada com sucesso");
          resolve(success);
        }
      });
    });

    return transporter;
  } catch (error) {
    console.error("Erro ao configurar transporter de email:", error);
    throw error;
  }
}

const LIGHT_MODE_HEAD = `<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<style>
:root { color-scheme: light only; }
[data-ogsc] body, [data-ogsb] body { background-color: #ffffff !important; color: #000000 !important; }
u + .body { background-color: #ffffff !important; }
@media (prefers-color-scheme: dark) {
  body, table, div, p, td, th, span, h1, h2, h3, h4, h5, h6 {
    background-color: #ffffff !important;
    color: #000000 !important;
  }
}
</style>`;

function wrapHtmlWithLightMode(html: string): string {
  const lower = html.toLowerCase();

  // Se já é um documento HTML completo, injeta as metas no <head> e força o body
  if (lower.includes("<head")) {
    // Injetar metas de light mode depois do <head...>
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n${LIGHT_MODE_HEAD}`);

    // Forçar background branco no <body>
    if (lower.includes("<body")) {
      html = html.replace(
        /<body([^>]*)>/i,
        (match, attrs) => {
          // Se já tem style, adiciona background
          if (attrs.includes("style=")) {
            return match.replace(
              /style="([^"]*)"/i,
              'style="$1; background-color:#ffffff !important;"'
            );
          }
          return `<body${attrs} style="background-color:#ffffff !important;">`;
        }
      );
    }
    return html;
  }

  // Se é HTML parcial (sem <html>/<head>), envolve num documento completo
  return `<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${LIGHT_MODE_HEAD}
</head>
<body class="body" style="margin:0; padding:0; background-color:#ffffff !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">
${html}
</body>
</html>`;
}

export async function sendEmailWithRetry(
  emailOptions: any,
  maxRetries: number = 3,
  hotel?: Hotel
) {
  // Aplicar wrapper de light mode no HTML
  if (emailOptions.html) {
    emailOptions.html = wrapHtmlWithLightMode(emailOptions.html);
  }

  let lastError: any;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const transporter = await getTransporter(hotel);

      return await new Promise((resolve, reject) => {
        transporter.sendMail(emailOptions, (error: any, info: any) => {
          if (error) {
            console.error(`Tentativa ${attempt} falhou:`, error);
            reject(error);
          } else {
            console.log(
              `Email enviado com sucesso na tentativa ${attempt}:`,
              info.messageId
            );
            resolve(info);
          }
        });
      });
    } catch (error: any) {
      lastError = error;
      console.error(
        `Tentativa ${attempt} de ${maxRetries} falhou:`,
        error.message
      );

      // Se não for a última tentativa, aguarda antes de tentar novamente
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
        console.log(`Aguardando ${delay}ms antes da próxima tentativa...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  // Se todas as tentativas falharam, loga o erro mas não quebra o servidor
  console.error("Todas as tentativas de envio de email falharam:", lastError);
  throw new Error(
    `Falha no envio de email após ${maxRetries} tentativas: ${lastError.message}`
  );
}

// Função para verificar se o serviço de email está funcionando
export async function checkEmailService() {
  try {
    const transporter = await getTransporter();
    return { status: "ok", message: "Serviço de email funcionando" };
  } catch (error: any) {
    return {
      status: "error",
      message: `Serviço de email indisponível: ${error.message}`
    };
  }
}
