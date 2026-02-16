import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { autenticarToken } from "../middleware/auth";
import { headersSchema } from "../utils/scheme";
import { MultipartFile } from "@fastify/multipart";
import { sendEmailWithRetry } from "../services/nodeMailer";
import { prisma } from "../lib/prisma";
import { readFileSync } from "fs";
import { join } from "path";
import { Hotel } from "@prisma/client";

interface ReservaInfo {
  idReserva: string;
}

export async function envioPDFRoutes(app: FastifyInstance) {
  app.register(require("@fastify/multipart"), {
    limits: {
      fileSize: 15 * 1024 * 1024 // 15MB
    }
  });

  app.post(
    "/enviarPDF/confirmacaoReserva",
    {
      preHandler: autenticarToken,
      schema: {
        summary:
          "Enviar PDFs para e-mail pelo MultipartForm para confirmação de reserva",
        description:
          "Envia os campos: (idReserva, email, title, file) pelo MultipartForm",
        tags: ["PDF"],
        headers: headersSchema,
        response: {
          200: z.object({ message: z.string() }),
          400: z.object({ message: z.string() }),
          500: z.object({ message: z.string() })
        }
      }
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const files: { buffer: Buffer; filename: string }[] = [];
        const parts = request.parts();

        let email: string | undefined;
        let title: string | undefined;
        let reservaInfo: Partial<ReservaInfo> = {};

        for await (const part of parts) {
          if (part.type === "file" && part.mimetype === "application/pdf") {
            const fileBuffer = await part.toBuffer();
            files.push({ buffer: fileBuffer, filename: part.filename });
          } else if (part.type === "field") {
            switch (part.fieldname) {
              case "email":
                email = part.value as string;
                break;
              case "title":
                title = part.value as string;
                break;
              case "idReserva":
                reservaInfo.idReserva = part.value as string;
                break;
            }
          }
        }

        if (!reservaInfo.idReserva) {
          return reply
            .status(400)
            .send({ message: "Número da reserva é obrigatório" });
        }

        const searchReserva = await prisma.reserva.findUnique({
          where: { id: reservaInfo.idReserva },
          select: {
            id: true,
            numeroReserva: true,
            valorAdicional: true,
            opcao: true,
            adicional: true,
            cotacao: {
              select: {
                nomeUsuario: true,
                suite: true,
                checkIn: true,
                checkOut: true,
                porcentagemDesconto: true,
                quantidadeDeQuartos: true,
                adultos: true,
                criancas: true,
                precoCafeDaManha: true,
                precoCafeEJantar: true,
                precoPensaoCompleta: true,
                hotel: true
              }
            }
          }
        });

        if (!searchReserva) {
          return reply.status(400).send({ message: "Reserva não encontrada" });
        }

        if (files.length === 0) {
          return reply
            .status(400)
            .send({ message: "Nenhum arquivo PDF válido encontrado" });
        }
        if (!email || !title) {
          return reply
            .status(400)
            .send({ message: "Email e título são obrigatórios" });
        }

        const attachments = files.map((file) => ({
          filename: file.filename,
          content: file.buffer
        }));

        try {
          let emailBody;
          let emailConfigHotel: Hotel = "MABU_THERMAS"; // Valor padrão

          switch (searchReserva.cotacao.hotel) {
            case "MABU_THERMAS":
              emailConfigHotel = "MABU_THERMAS";

              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0; background-color: #ffffff; padding: 0; justify-content: start; align-items: start">
              <style>
                @media screen and (max-width: 600px) {
                  .header-image {
                    height: 50px !important;
                    min-height: 50px !important;
                  }
                }
                @media screen and (max-width: 400px) {
                  .header-image {
                    height: 30px !important;
                    min-height: 30px !important;
                  }
                }
              </style>
              <div style="padding: 0; margin: 0; width: 100%;">
                <div class="header-image" style="width: 100%; height: 70px; justify-content: start; align-items: start; min-height: 70px; max-height: 90px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/Header-768px_yzf23q.png'); background-size: contain; background-position: center; background-repeat: no-repeat; margin: 0;"></div>
                
                <h1 style="color: #2c3e50; font-size: 16px; margin: 0; padding: 0;">✅ Reserva Confirmada Nº RE500${
                  searchReserva.numeroReserva
                }</h1>
                
                <p style="font-size: 10px; line-height: 1.3;">👨‍💻 Olá, ${
                  searchReserva.cotacao.nomeUsuario
                },</p>
                
                <p style="font-size: 10px; line-height: 1.3;">
                  🏨 Sua reserva no Mabu Thermas Grand Resort está confirmada para 
                  ${searchReserva.cotacao.checkIn} a 
                  ${searchReserva.cotacao.checkOut}.
                </p>
                
                <h2 style="color: #34495e; font-size: 12px; margin-top: 15px;">🔹 Detalhes</h2>
                <ul style="list-style: none; padding: 0; font-size: 10px; line-height: 1.3;">
                  <li>🛏 Suíte: ${
                    searchReserva.cotacao.suite ||
                    "Padrão" + " " + searchReserva.cotacao.quantidadeDeQuartos
                  }</li>
                  <li>👫 Adultos: ${searchReserva.cotacao.adultos}</li>
                  <li>👧 Crianças: ${searchReserva.cotacao.criancas}</li>
                  <li>🍽 Pensão: ${
                    searchReserva.opcao === "precoCafeDaManha"
                      ? "Café da Manhã"
                      : searchReserva.opcao === "precoCafeEJantar"
                      ? "Café e Jantar"
                      : "Pensão Completa"
                  }</li>
                  <li>🎁 Pacote: Promocional</li>
                  <li>💵 Valor hospedagem: R$ ${
                    searchReserva.opcao === "precoCafeDaManha"
                      ? (
                          searchReserva.cotacao.precoCafeDaManha *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : searchReserva.opcao === "precoCafeEJantar"
                      ? (
                          searchReserva.cotacao.precoCafeEJantar *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : (
                          searchReserva.cotacao.precoPensaoCompleta *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                  }</li>
                  <li>📦 Adicional: R$ ${
                    searchReserva.valorAdicional
                      ? searchReserva.valorAdicional.toFixed(2)
                      : "00,00"
                  }
                  </li>
                </ul>
                
                <h2 style="color: #34495e; font-size: 12px; margin-top: 15px;">🔹 Serviços</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                  <li>Blue Park</li>
                  <li>Piscina e lazer</li>
                  <li>Wi-Fi grátis</li>
                  <li>Recreação</li>
                </ul>
                
                <p style="font-size: 10px; line-height: 1.3; margin-top: 15px;">
                  Obrigado por escolher o Mabu Thermas Grand Resort. Qualquer dúvida, estamos à disposição 😊
                </p>
              </div>
            </div>
          `;
              break;
            case "HOT_BEACH_RESORT":
              emailConfigHotel = "HOT_BEACH_RESORT";

              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0 auto; background-color: #ffffff; padding: 0;">
              <div style="width: 100%; height: 80px; min-height: 80px; max-height: 110px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/TITLE_p7jnhl-removebg-preview_y2olxr.png'); background-size: 100% 100%; background-position: center; background-repeat: no-repeat;"></div>

              <div style="width: 100%; text-align: center; padding: 0;">
                <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/CONFIRMA%C3%87%C3%83O_DE_RESERVA-remove_m7vrg9.png"
                    alt="Recepção Hot Beach"
                    style="width: 100%; height: auto; border-radius: 0; display: block;" />
              </div>

                <p style="font-size: 10px; line-height: 1.3;">👨‍💻 Olá, ${
                  searchReserva.cotacao.nomeUsuario
                },</p>
                
                <p style="font-size: 10px; line-height: 1.3;">
                  🏨 Sua reserva foi confirmada e estamos muito felizes em recebê-lo no Hot Beach Resort! 🌴 
                </p>
                <p style="font-size: 10px; line-height: 1.3;">Aqui estão algumas orientações importantes para garantir que sua estadia seja ainda mais incrível:</p>

                <h2 style="color: #34495e; font-size: 12px; margin-top: 15px;">🔹 Detalhes da Sua Reserva</h2>
                <ul style="list-style: none; padding: 0; font-size: 10px; line-height: 1.3;">
                  <li>🛏 Suíte: ${
                    searchReserva.cotacao.suite ||
                    "Padrão" + " " + searchReserva.cotacao.quantidadeDeQuartos
                  }</li>
                  <li>📅 Datas: ${searchReserva.cotacao.checkIn} a ${
                searchReserva.cotacao.checkOut
              }</li>
                  <li>📌 Número da Reserva: Nº RE500${
                    searchReserva.numeroReserva
                  }</li>
                  <li>💵 Valor hospedagem: R$ ${
                    searchReserva.opcao === "precoCafeDaManha"
                      ? (
                          searchReserva.cotacao.precoCafeDaManha *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : searchReserva.opcao === "precoCafeEJantar"
                      ? (
                          searchReserva.cotacao.precoCafeEJantar *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : (
                          searchReserva.cotacao.precoPensaoCompleta *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                  }</li>
                  <li>📦 Adicional: R$ ${
                    searchReserva.valorAdicional
                      ? searchReserva.valorAdicional.toFixed(2)
                      : "00,00"
                  }</li>
                </ul>
                
                <h2 style="color: #34495e; font-size: 12px;">🔹📝 O que você precisa fazer antes de chegar:</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>1.	<strong>Pagamento:</strong> Certifique-se de que o pagamento foi realizado corretamente. Caso tenha feito via transferência bancária, envie o comprovante para um de nossos atendentes.</li>
                <li>2.	<strong>Check-in:</strong> O horário de check-in é a partir das 15:00 e o check-out deve ser realizado até as 12:00. Caso precise de uma alteração, nos avise com antecedência.</li>
                <li>3.	<strong>Documentos:</strong> Não se esqueça de levar um documento de identidade com foto para o check-in</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹📲 Acesso ao Parque e Benefícios</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	<strong>Acesso ao Park:</strong> Seu ingresso está incluso no pacote e você poderá acessar o parque durante sua estadia.</li>
                <li>•	<strong>Wi-Fi Gratuito:</strong> Disponível em todas as áreas comuns do hotel e nas suítes.</li>  
                <li>•	<strong>Serviços Extras:</strong> Se desejar algum serviço adicional, como transfer, agendamento de refeições ou massagens, entre em contato conosco com antecedência.</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹🛎️ Durante a Estadia</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	<strong>Equipe de Atendimento:</strong> Estamos à disposição 24 horas para atender você e garantir que sua experiência seja inesquecível.</li>
                <li>•	<strong>Regras de Segurança:</strong> Nosso hotel segue todas as normas de segurança e saúde para garantir o bem-estar de todos os hóspedes.</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹📞 Fale Conosco</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	Se tiver alguma dúvida ou precisar de ajuda com algo, estamos disponíveis pelo WhatsApp: 17 2018-2094 ou pelo telefone 17 2018-2161.</li>
                <li>•	Estamos muito animados para recebê-lo e garantir que sua estadia seja incrível! 🌟</li>
                </ul>
              </div>
            </div>
              `;
              break;
            case "HOT_BEACH_SUITE":
              emailConfigHotel = "HOT_BEACH_RESORT";

              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0 auto; background-color: #ffffff; padding: 0;">
              <div style="width: 100%; height: 80px; min-height: 80px; max-height: 110px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/TITLE_p7jnhl-removebg-preview_y2olxr.png'); background-size: 100% 100%; background-position: center; background-repeat: no-repeat;"></div>

              <div style="width: 100%; text-align: center; padding: 0;">
                <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/CONFIRMA%C3%87%C3%83O_DE_RESERVA-remove_m7vrg9.png"
                    alt="Recepção Hot Beach"
                    style="width: 100%; height: auto; border-radius: 0; display: block;" />
              </div>

                <p style="font-size: 10px; line-height: 1.3;">👨‍💻 Olá, ${
                  searchReserva.cotacao.nomeUsuario
                },</p>
                
                <p style="font-size: 10px; line-height: 1.3;">
                  🏨 Sua reserva foi confirmada e estamos muito felizes em recebê-lo no Hot Beach Suites! 🌴 
                </p>
                <p style="font-size: 10px; line-height: 1.3;">Aqui estão algumas orientações importantes para garantir que sua estadia seja ainda mais incrível:</p>

                <h2 style="color: #34495e; font-size: 12px; margin-top: 15px;">🔹 Detalhes da Sua Reserva</h2>
                <ul style="list-style: none; padding: 0; font-size: 10px; line-height: 1.3;">
                  <li>🛏 Suíte: ${
                    searchReserva.cotacao.suite ||
                    "Padrão" + " " + searchReserva.cotacao.quantidadeDeQuartos
                  }</li>
                  <li>📅 Datas: ${searchReserva.cotacao.checkIn} a ${
                searchReserva.cotacao.checkOut
              }</li>
                  <li>📌 Número da Reserva: Nº RE500${
                    searchReserva.numeroReserva
                  }</li>
                  <li>💵 Valor hospedagem: R$ ${
                    searchReserva.opcao === "precoCafeDaManha"
                      ? (
                          searchReserva.cotacao.precoCafeDaManha *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : searchReserva.opcao === "precoCafeEJantar"
                      ? (
                          searchReserva.cotacao.precoCafeEJantar *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                      : (
                          searchReserva.cotacao.precoPensaoCompleta *
                          (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                        ).toFixed(2)
                  }</li>
                  <li>📦 Adicional: R$ ${
                    searchReserva.valorAdicional
                      ? searchReserva.valorAdicional.toFixed(2)
                      : "00,00"
                  }</li>
                </ul>
                
                <h2 style="color: #34495e; font-size: 12px;">🔹📝 O que você precisa fazer antes de chegar:</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>1.	<strong>Pagamento:</strong> Certifique-se de que o pagamento foi realizado corretamente. Caso tenha feito via transferência bancária, envie o comprovante para um de nossos atendentes.</li>
                <li>2.	<strong>Check-in:</strong> O horário de check-in é a partir das 15:00 e o check-out deve ser realizado até as 12:00. Caso precise de uma alteração, nos avise com antecedência.</li>
                <li>3.	<strong>Documentos:</strong> Não se esqueça de levar um documento de identidade com foto para o check-in</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹📲 Acesso ao Parque e Benefícios</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	<strong>Acesso ao Park:</strong> Seu ingresso está incluso no pacote e você poderá acessar o parque durante sua estadia.</li>
                <li>•	<strong>Wi-Fi Gratuito:</strong> Disponível em todas as áreas comuns do hotel e nas suítes.</li>  
                <li>•	<strong>Serviços Extras:</strong> Se desejar algum serviço adicional, como transfer, agendamento de refeições ou massagens, entre em contato conosco com antecedência.</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹🛎️ Durante a Estadia</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	<strong>Equipe de Atendimento:</strong> Estamos à disposição 24 horas para atender você e garantir que sua experiência seja inesquecível.</li>
                <li>•	<strong>Regras de Segurança:</strong> Nosso hotel segue todas as normas de segurança e saúde para garantir o bem-estar de todos os hóspedes.</li>
                </ul>
                <h2 style="color: #34495e; font-size: 12px;">🔹📞 Fale Conosco</h2>
                <ul style="font-size: 10px; line-height: 1.3;">
                <li>•	Se tiver alguma dúvida ou precisar de ajuda com algo, estamos disponíveis pelo WhatsApp: 17 2018-2094 ou pelo telefone 17 2018-2161.</li>
                <li>•	Estamos muito animados para recebê-lo e garantir que sua estadia seja incrível! 🌟</li>
                </ul>
              </div>
            </div>
              `;
              break;
            case "JAPARATINGA": {
              emailConfigHotel = "JAPARATINGA";

              const nome = searchReserva.cotacao.nomeUsuario ?? "Hóspede";
              const checkIn = searchReserva.cotacao.checkIn ?? "-";
              const checkOut = searchReserva.cotacao.checkOut ?? "-";

              const suite = searchReserva.cotacao.suite
                ? searchReserva.cotacao.suite
                : `Padrão ${
                    searchReserva.cotacao.quantidadeDeQuartos ?? ""
                  }`.trim();

              const numeroReserva = `RE${searchReserva.numeroReserva ?? ""}`;

              const valorHospedagem =
                searchReserva.opcao === "precoCafeDaManha"
                  ? (
                      searchReserva.cotacao.precoCafeDaManha *
                      (1 -
                        (searchReserva.cotacao.porcentagemDesconto ?? 0) / 100)
                    ).toFixed(2)
                  : searchReserva.opcao === "precoCafeEJantar"
                  ? (
                      searchReserva.cotacao.precoCafeEJantar *
                      (1 -
                        (searchReserva.cotacao.porcentagemDesconto ?? 0) / 100)
                    ).toFixed(2)
                  : (
                      searchReserva.cotacao.precoPensaoCompleta *
                      (1 -
                        (searchReserva.cotacao.porcentagemDesconto ?? 0) / 100)
                    ).toFixed(2);

              const adicional =
                searchReserva.valorAdicional != null
                  ? Number(searchReserva.valorAdicional).toFixed(2)
                  : "0.00";

              // Se você tiver o "pensão" (ex: Café da manhã / Meia pensão / Completa), ajuste aqui:
              const pensaoLabel =
                searchReserva.opcao === "precoCafeDaManha"
                  ? "Café da manhã"
                  : searchReserva.opcao === "precoCafeEJantar"
                  ? "Café + Jantar"
                  : "Pensão Completa";

              // URLs (troque como quiser)
              const headerBgUrl =
                "https://res.cloudinary.com/dumcjx5d8/image/upload/C%C3%B3pia_De_C%C3%B3pia_De_01245E_-_1_1_qarflf.png";

              const footerImgUrl =
                "https://res.cloudinary.com/dumcjx5d8/image/upload/footer_sy92do.png";

              emailBody = `
              <!doctype html>
              <html lang="pt-BR">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1" />
                  <title>Confirmação de Reserva</title>
                </head>
                <body style="margin:0;padding:0;background:#f5f7fa;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f5f7fa;">
                    <tr>
                      <td align="center" style="padding:20px 12px;">
                        <!-- Container -->
                        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
                          style="width:600px;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;">
                          
                          <!-- Header banner -->
                          <tr>
                            <td style="padding:0;">
                              <img
                                src="${headerBgUrl}"
                                alt="Japaratinga Header"
                                width="600"
                                style="
                                  width:100%;
                                  max-width:600px;
                                  height:auto;
                                  display:block;
                                  border:0;
                                  outline:none;
                                  text-decoration:none;
                                "
                              />
                            </td>
                          </tr>

                          <!-- Content -->
                          <tr>
                            <td style="padding:18px 22px 6px 22px;font-family:Arial, Helvetica, sans-serif;color:#1f2d3d;">
                              
                              <div style="font-size:16px;font-weight:700;color:#0b6f86;margin:2px 0 14px 0;">
                                ✅ Confirmação de Reserva&nbsp; N° ${numeroReserva}
                              </div>

                              <div style="font-size:14px;line-height:1.55;margin:0 0 10px 0;">
                                👨‍💻 <strong>Prezado(a) ${nome},</strong>
                              </div>

                              <div style="font-size:14px;line-height:1.55;margin:0 0 14px 0;">
                                🏨 É com prazer que confirmamos sua reserva no <strong>Japaratinga Lounge Resort</strong>
                                para o período de <strong>${checkIn}</strong> a <strong>${checkOut}</strong>.
                              </div>

                              <!-- Section: Detalhes -->
                              <div style="margin-top:10px;">
                                <div style="font-size:15px;font-weight:700;color:#0b6f86;margin:0 0 10px 0;">
                                  ◆ Detalhes da Reserva
                                </div>

                                <div style="font-size:14px;line-height:1.6;">
                                  🛏️ Número de quartos: <strong>${
                                    searchReserva.cotacao.quantidadeDeQuartos ??
                                    "-"
                                  }</strong><br/>
                                  👨‍👩‍👧‍👦 Número de adultos: <strong>${
                                    searchReserva.cotacao.adultos ?? "-"
                                  }</strong><br/>
                                  👶 Número de crianças: <strong>${
                                    searchReserva.cotacao.criancas ?? "-"
                                  }</strong><br/>
                                  🍽️ Pensão inclusa: <strong>${pensaoLabel}</strong><br/>
                                  ➕ Adicional: <strong>R$ ${adicional}</strong><br/>
                                  💵 Preço: <strong>R$ ${valorHospedagem}</strong><br/>
                                  🧾 Suíte: <strong>${suite}</strong>
                                </div>
                              </div>

                              <!-- Divider -->
                              <div style="height:1px;background:#e8eef3;margin:16px 0;"></div>

                              <!-- Section: Informações Importantes -->
                              <div>
                                <div style="font-size:15px;font-weight:700;color:#0b6f86;margin:0 0 10px 0;">
                                  ◆ Informações Importantes
                                </div>

                                <div style="font-size:14px;line-height:1.6;">
                                  🕒 Check-in: <strong>15:00</strong><br/>
                                  🕛 Check-out: <strong>12:00</strong><br/>
                                  ⚠️ Política de cancelamento:<br/>
                                  <span style="display:inline-block;margin-top:4px;">
                                    Reserva reembolsável com <strong>48 horas</strong> de antecedência antes do Check-in
                                  </span>
                                </div>
                              </div>

                              <!-- Divider -->
                              <div style="height:1px;background:#e8eef3;margin:16px 0;"></div>

                              <!-- Section: Serviços Disponíveis -->
                              <div>
                                <div style="font-size:15px;font-weight:700;color:#0b6f86;margin:0 0 10px 0;">
                                  ◆ Serviços Disponíveis
                                </div>

                                <ol style="margin:0;padding:0 0 0 18px;font-size:14px;line-height:1.7;">
                                  <li>Acesso ilimitado</li>
                                  <li>Piscina e área de lazer</li>
                                  <li>Wi-Fi gratuito</li>
                                  <li>Área de recreação</li>
                                </ol>
                              </div>

                              <!-- Divider -->
                              <div style="height:1px;background:#e8eef3;margin:16px 0;"></div>

                              <!-- Section: Localização -->
                              <div>
                                <div style="font-size:15px;font-weight:700;color:#0b6f86;margin:0 0 10px 0;">
                                  ◆ Localização
                                </div>

                                <div style="font-size:14px;line-height:1.6;">
                                  Endereço: <strong>AL 101 NORTE KM 128 N° 33C, Japaratinga - AL</strong>
                                </div>
                              </div>

                              <div style="font-size:14px;line-height:1.55;margin:16px 0 18px 0;">
                                Agradecemos pela preferência em escolher o Japaratinga Lounge Resort para sua estadia.
                                Caso tenha alguma dúvida ou precise de mais informações estamos à disposição 😊
                              </div>

                            </td>
                          </tr>

                          <!-- Footer image -->
                          <tr>
                            <td style="padding:0;">
                              <img src="${footerImgUrl}" alt="Japaratinga - Footer" width="600"
                                style="width:100%;max-width:600px;display:block;border:0;outline:none;text-decoration:none;" />
                            </td>
                          </tr>

                        </table>
                        <!-- /Container -->
                      </td>
                    </tr>
                  </table>
                </body>
              </html>
              `;
              break;
            }
          }

          const searchEmailConfig = await prisma.configuracaoEmail.findFirst({
            where: {
              hotel: emailConfigHotel
            },
            select: {
              email: true,
              nome: true
            }
          });

          if (!searchEmailConfig) {
            throw new Error("Configuração de e-mail não encontrada");
          }

          // Personalizar título baseado no hotel
          let personalizedTitle: string;
          switch (searchReserva.cotacao.hotel) {
            case "MABU_THERMAS":
              personalizedTitle = "HOTEL MABU THERMAS - CONFIRMAÇÃO DE RESERVA";
              break;
            case "HOT_BEACH_RESORT":
              personalizedTitle =
                "HOTEL HOT BEACH RESORT - CONFIRMAÇÃO DE RESERVA";
              break;
            case "HOT_BEACH_SUITE":
              personalizedTitle =
                "HOTEL HOT BEACH SUITES - CONFIRMAÇÃO DE RESERVA";
              break;
            case "JAPARATINGA":
              personalizedTitle = "HOTEL JAPARATINGA - CONFIRMAÇÃO DE RESERVA";
              break;
            default:
              personalizedTitle = title;
          }

          await sendEmailWithRetry(
            {
              from: {
                name: searchEmailConfig.nome,
                address: searchEmailConfig.email || "noreply@mabu.com"
              },
              to: [email],
              subject: personalizedTitle,
              html: emailBody,
              attachments
            },
            3,
            emailConfigHotel
          );

          return reply
            .status(200)
            .send({ message: "Arquivos enviados com sucesso" });
        } catch (emailError) {
          console.error("Erro ao enviar e-mail:", emailError);
          return reply.status(503).send({
            message:
              "Falha no envio do e-mail. Verifique a configuração de e-mail/senha."
          });
        }
      } catch (error) {
        console.error("Erro ao processar arquivos:", error);
        return reply.status(500).send({ message: "Erro interno do servidor" });
      }
    }
  );

  app.post(
    "/enviarPDF/cotacao",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Enviar PDFs para e-mail pelo MultipartForm para Cotacao",
        description:
          "Envia os campos: (idReserva, email, title, file, hotel) pelo MultipartForm, caso não seja enviado o hotel, será enviado o MABU_THERMAS, para enviar para qualquer hotel do Hot Beach, é necessário enviar o hotel como HOT_BEACH_RESORT. Para JAPARATINGA, a apresentação da suite é definida automaticamente com base no idReserva da cotação",
        tags: ["PDF"],
        headers: headersSchema,
        response: {
          200: z.object({ message: z.string() }),
          400: z.object({ message: z.string() }),
          500: z.object({ message: z.string() })
        }
      }
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const files: { buffer: Buffer; filename: string }[] = [];
        const parts = request.parts();

        let email: string | undefined;
        let title: string | undefined;
        let hotel: Hotel | undefined;
        let idReserva: string | undefined;

        for await (const part of parts) {
          if (part.type === "file") {
            const fileBuffer = await part.toBuffer();
            files.push({ buffer: fileBuffer, filename: part.filename });
          } else if (part.type === "field") {
            switch (part.fieldname) {
              case "email":
                email = part.value as string;
                break;
              case "title":
                title = part.value as string;
                break;
              case "hotel":
                hotel = part.value as Hotel;
                break;
              case "idReserva":
                idReserva = part.value as string;
                break;
            }
          }
        }

        if (!hotel || hotel === undefined) {
          hotel = "MABU_THERMAS";
        }

        if (files.length === 0) {
          return reply
            .status(400)
            .send({ message: "Nenhum arquivo PDF válido encontrado" });
        }
        if (!email || !title) {
          return reply
            .status(400)
            .send({ message: "Email e título são obrigatórios" });
        }

        const attachments = files.map((file) => ({
          filename: file.filename,
          content: file.buffer
        }));

        try {
          let htmlPath: string;
          let emailBody: string = "";
          let emailConfigHotel: Hotel;

          switch (hotel) {
            case "MABU_THERMAS":
              emailConfigHotel = "MABU_THERMAS";
              htmlPath = join(
                __dirname,
                "..",
                "routes",
                "Cotacao",
                "apresentacao.html"
              );
              // Ler arquivo detectando encoding automaticamente
              const htmlBuffer = readFileSync(htmlPath);

              // Detectar encoding baseado no BOM
              if (htmlBuffer[0] === 0xff && htmlBuffer[1] === 0xfe) {
                // UTF-16 LE - remover os 2 bytes do BOM
                const bufferWithoutBOM = htmlBuffer.slice(2);
                emailBody = bufferWithoutBOM.toString("utf16le");
              } else if (
                htmlBuffer[0] === 0xef &&
                htmlBuffer[1] === 0xbb &&
                htmlBuffer[2] === 0xbf
              ) {
                // UTF-8 BOM - remover os 3 bytes do BOM
                const bufferWithoutBOM = htmlBuffer.slice(3);
                emailBody = bufferWithoutBOM.toString("utf8");
              } else {
                // UTF-8 sem BOM
                emailBody = htmlBuffer.toString("utf8");
              }

              // Limpar caracteres de controle residuais
              emailBody = emailBody.replace(/^\uFEFF/, "").trim();
              break;
            case "HOT_BEACH_RESORT":
              emailConfigHotel = "HOT_BEACH_RESORT";
              htmlPath = join(
                __dirname,
                "..",
                "routes",
                "Cotacao",
                "apresentacao_hot_beach.html"
              );
              // Ler arquivo detectando encoding automaticamente
              const htmlBufferHotBeach = readFileSync(htmlPath);

              // Detectar encoding baseado no BOM
              if (
                htmlBufferHotBeach[0] === 0xff &&
                htmlBufferHotBeach[1] === 0xfe
              ) {
                // UTF-16 LE - remover os 2 bytes do BOM
                const bufferWithoutBOM = htmlBufferHotBeach.slice(2);
                emailBody = bufferWithoutBOM.toString("utf16le");
              } else if (
                htmlBufferHotBeach[0] === 0xef &&
                htmlBufferHotBeach[1] === 0xbb &&
                htmlBufferHotBeach[2] === 0xbf
              ) {
                // UTF-8 BOM - remover os 3 bytes do BOM
                const bufferWithoutBOM = htmlBufferHotBeach.slice(3);
                emailBody = bufferWithoutBOM.toString("utf8");
              } else {
                // UTF-8 sem BOM
                emailBody = htmlBufferHotBeach.toString("utf8");
              }

              // Limpar caracteres de controle residuais
              emailBody = emailBody.replace(/^\uFEFF/, "").trim();
              break;
            case "HOT_BEACH_SUITE":
              emailConfigHotel = "HOT_BEACH_RESORT";
              htmlPath = join(
                __dirname,
                "..",
                "routes",
                "Cotacao",
                "apresentacao_hot_beach.html"
              );
              // Ler arquivo detectando encoding automaticamente
              const htmlBufferHotBeachSuite = readFileSync(htmlPath);

              // Detectar encoding baseado no BOM
              if (
                htmlBufferHotBeachSuite[0] === 0xff &&
                htmlBufferHotBeachSuite[1] === 0xfe
              ) {
                // UTF-16 LE - remover os 2 bytes do BOM
                const bufferWithoutBOM = htmlBufferHotBeachSuite.slice(2);
                emailBody = bufferWithoutBOM.toString("utf16le");
              } else if (
                htmlBufferHotBeachSuite[0] === 0xef &&
                htmlBufferHotBeachSuite[1] === 0xbb &&
                htmlBufferHotBeachSuite[2] === 0xbf
              ) {
                // UTF-8 BOM - remover os 3 bytes do BOM
                const bufferWithoutBOM = htmlBufferHotBeachSuite.slice(3);
                emailBody = bufferWithoutBOM.toString("utf8");
              } else {
                // UTF-8 sem BOM
                emailBody = htmlBufferHotBeachSuite.toString("utf8");
              }

              // Limpar caracteres de controle residuais
              emailBody = emailBody.replace(/^\uFEFF/, "").trim();
              break;
            case "JAPARATINGA":
              emailConfigHotel = "JAPARATINGA";
              htmlPath = join(
                __dirname,
                "..",
                "routes",
                "Cotacao",
                "apresentacao_japaratinga.html"
              );
              const htmlBufferJaparatinga = readFileSync(htmlPath);
              if (
                htmlBufferJaparatinga[0] === 0xff &&
                htmlBufferJaparatinga[1] === 0xfe
              ) {
                const bufferWithoutBOM = htmlBufferJaparatinga.slice(2);
                emailBody = bufferWithoutBOM.toString("utf16le");
              } else if (
                htmlBufferJaparatinga[0] === 0xef &&
                htmlBufferJaparatinga[1] === 0xbb &&
                htmlBufferJaparatinga[2] === 0xbf
              ) {
                const bufferWithoutBOM = htmlBufferJaparatinga.slice(3);
                emailBody = bufferWithoutBOM.toString("utf8");
              } else {
                emailBody = htmlBufferJaparatinga.toString("utf8");
              }
              emailBody = emailBody.replace(/^\uFEFF/, "").trim();

              // Buscar suite da cotação pelo idReserva
              let suiteImageUrl: string;
              let suiteImageAlt: string;
              let suiteDaCotacao: string | null = null;

              if (idReserva) {
                const cotacao = await prisma.cotacao.findUnique({
                  where: { id: idReserva },
                  select: { suite: true }
                });
                suiteDaCotacao = cotacao?.suite ?? null;
              }

              const suiteNormalizada =
                suiteDaCotacao?.toUpperCase()?.trim() ?? "";

              switch (suiteNormalizada) {
                case "STANDARD":
                  suiteImageUrl =
                    "https://res.cloudinary.com/dumcjx5d8/image/upload/Standard_xkvcnb.png";
                  suiteImageAlt = "standard";
                  break;
                case "GARDEN SUITE":
                  suiteImageUrl =
                    "https://res.cloudinary.com/dumcjx5d8/image/upload/GardenSuite_eylxca.png";
                  suiteImageAlt = "garden suite";
                  break;
                case "GARDEN EXCLUSIVE":
                  suiteImageUrl =
                    "https://res.cloudinary.com/dumcjx5d8/image/upload/GardenExclusive_i2b8ek.png";
                  suiteImageAlt = "garden exclusive";
                  break;
                default:
                  // SMART como padrão
                  suiteImageUrl =
                    "https://res.cloudinary.com/dumcjx5d8/image/upload/Smart_yew6jo.png";
                  suiteImageAlt = "smart";
                  break;
              }
              emailBody = emailBody
                .replace("{{SUITE_IMAGE_URL}}", suiteImageUrl)
                .replace("{{SUITE_IMAGE_ALT}}", suiteImageAlt);
              break;
            default:
              return reply
                .status(400)
                .send({ message: "Hotel não encontrado" });
          }

          const searchEmailConfig = await prisma.configuracaoEmail.findFirst({
            where: {
              hotel: emailConfigHotel
            },
            select: {
              email: true,
              nome: true
            }
          });

          if (!searchEmailConfig) {
            throw new Error("Configuração de e-mail não encontrada");
          }

          // Validar se o HTML foi lido corretamente
          if (!emailBody || emailBody.length < 100) {
            throw new Error("Erro ao ler o arquivo HTML de apresentação");
          }

          // Log para debug do conteúdo
          console.log(
            "HTML carregado, primeiros 200 caracteres:",
            emailBody.substring(0, 200)
          );

          // Personalizar título baseado no hotel
          let personalizedTitle: string;
          switch (hotel) {
            case "MABU_THERMAS":
              personalizedTitle = "HOTEL MABU THERMAS - COTAÇÃO";
              break;
            case "HOT_BEACH_RESORT":
              personalizedTitle = "HOTEL HOT BEACH RESORT - COTAÇÃO";
              break;
            case "HOT_BEACH_SUITE":
              personalizedTitle = "HOTEL HOT BEACH SUITES - COTAÇÃO";
              break;
            case "JAPARATINGA":
              personalizedTitle = "HOTEL JAPARATINGA - COTAÇÃO";
              break;
            default:
              personalizedTitle = title;
          }

          await sendEmailWithRetry(
            {
              from: {
                name: searchEmailConfig.nome,
                address: searchEmailConfig.email || "noreply@mabu.com"
              },
              to: [email],
              subject: personalizedTitle,
              html: emailBody,
              attachments
            },
            3,
            emailConfigHotel
          );

          return reply
            .status(200)
            .send({ message: "Arquivos enviados com sucesso" });
        } catch (emailError) {
          console.error("Erro ao enviar e-mail:", emailError);
          return reply.status(500).send({ message: "Erro ao enviar e-mail" });
        }
      } catch (error) {
        console.error("Erro ao processar arquivos:", error);
        return reply.status(500).send({ message: "Erro interno do servidor" });
      }
    }
  );

  app.post(
    "/enviarPDF/reserva/:reservaId",
    {
      preHandler: autenticarToken,
      schema: {
        summary: "Enviar PDFs para e-mail pelo MultipartForm para Cotacao",
        description:
          "Envia os campos: (idReserva, email, title, file) pelo MultipartForm",
        tags: ["PDF"],
        headers: headersSchema,
        response: {
          200: z.object({ message: z.string() }),
          400: z.object({ message: z.string() }),
          500: z.object({ message: z.string() })
        }
      }
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { reservaId } = request.params as { reservaId: string };

        if (!reservaId) {
          return reply
            .status(400)
            .send({ message: "Número da reserva é obrigatório" });
        }

        const searchReserva = await prisma.reserva.findUnique({
          where: { id: reservaId },
          select: {
            id: true,
            opcao: true,
            checkoutUrl: true,
            adicional: true,
            valorAdicional: true,
            cotacao: {
              select: {
                nomeUsuario: true,
                quantidadeDeQuartos: true,
                suite: true,
                adultos: true,
                criancas: true,
                checkIn: true,
                checkOut: true,
                precoCafeDaManha: true,
                precoCafeEJantar: true,
                precoPensaoCompleta: true,
                porcentagemDesconto: true,
                usuario: {
                  select: {
                    linkWhatsApp: true
                  }
                },
                hotel: true
              }
            }
          }
        });

        if (!searchReserva) {
          return reply.status(400).send({ message: "Reserva não encontrada" });
        }

        const files: { buffer: Buffer; filename: string }[] = [];
        const parts = request.parts();

        let email: string | undefined;
        let title: string | undefined;

        for await (const part of parts) {
          if (part.type === "file" && part.mimetype === "application/pdf") {
            const fileBuffer = await part.toBuffer();
            files.push({ buffer: fileBuffer, filename: part.filename });
          } else if (part.type === "field") {
            switch (part.fieldname) {
              case "email":
                email = part.value as string;
                break;
              case "title":
                title = part.value as string;
                break;
            }
          }
        }

        if (!email || !title) {
          return reply
            .status(400)
            .send({ message: "Email e título são obrigatórios" });
        }

        const attachments = files.map((file) => ({
          filename: file.filename,
          content: file.buffer
        }));

        try {
          const valorBase =
            searchReserva.opcao === "precoCafeDaManha"
              ? searchReserva.cotacao.precoCafeDaManha
              : searchReserva.opcao === "precoCafeEJantar"
              ? searchReserva.cotacao.precoCafeEJantar
              : searchReserva.cotacao.precoPensaoCompleta;

          let emailBody;
          let dadosPagamento;
          switch (searchReserva.cotacao.hotel) {
            case "MABU_THERMAS":
              dadosPagamento = await prisma.dadosPagamento.findUnique({
                where: { hotel: "MABU_THERMAS" },
                select: { nome: true, pix: true, nome_setor_financeiro: true }
              });

              if (!dadosPagamento) {
                return reply.status(400).send({
                  message:
                    "Dados de pagamento não encontrados para o MABU_THERMAS"
                });
              }

              // <div style="width: 100%; text-align: center; padding: 1rem 0;">
              //   <img src="https://firebasestorage.googleapis.com/v0/b/licitacao-c8322.appspot.com/o/ImagensCotacao%2Ffoto_reserva.png?alt=media&token=c0d49e77-c860-4d07-964a-a80424d1cdf1"
              //       alt="Recepção Mabu"
              //       style="width: 100%; height: auto; border-radius: 0.75rem;" />
              // </div>
              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0 auto; background-color: #ffffff; padding: 0;">
              <div style="width: 100%; height: 80px; min-height: 80px; max-height: 110px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/Header-768px_yzf23q.png'); background-size: contain; background-position: center; background-repeat: no-repeat;"></div>

              <div style="width: 100%; text-align: center; padding: 0;">
                <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/foto_reserva_b9pcb0.png"
                    alt="Recepção Mabu"
                    style="width: 100%; height: auto; border-radius: 0; display: block;" />
              </div>

              <div style="padding: 1rem;">
                <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600; margin: 0;">Olá, ${
                  searchReserva?.cotacao?.nomeUsuario || "Hóspede"
                }</h2>

                <div style="margin-top: 1rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">Recebemos o seu pedido de reserva com as seguintes informações:</h2>
                  <div style="font-size: 1rem; font-weight: 500; margin-top: 1rem;">
                    <p>Quartos: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.quantidadeDeQuartos
                    }</span></p>
                    <p>Suíte: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.suite || 1
                    }</span></p>
                    <p>Hóspedes: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.adultos +
                      searchReserva?.cotacao?.criancas
                    }</span></p>
                    <p>Pensão: <span style="color: #01245e;">${
                      searchReserva.opcao === "precoCafeDaManha"
                        ? "Café da Manhã"
                        : searchReserva.opcao === "precoCafeEJantar"
                        ? "Café e Jantar"
                        : "Pensão Completa"
                    }</span></p>
                    <p>Adicional: <span style="color: #01245e;">${
                      searchReserva?.adicional || "Nenhum"
                    }</span></p>
                    <p>Datas: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.checkIn
                    } - ${searchReserva?.cotacao?.checkOut}</span></p>
                    <br />
                    <p>Valor Hospedagem: <span style="color: #01245e;">R$ ${(
                      valorBase *
                      (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                    ).toFixed(2)} (sem taxas)</span></p>
                    <p>Adicional: <span style="color: #01245e;">R$ ${
                      searchReserva.valorAdicional?.toFixed(2) || "00,00"
                    }</span></p>
                  </div>
                </div>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <div style="font-size: 0.875rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">INFORMAÇÕES DE PAGAMENTO</h2>
                  <p>Para a sua segurança, nunca realize o PIX caso não apareça o nome da nossa Empresa. Todos os pagamentos são mediantes ao nosso CNPJ com o nome (${
                    dadosPagamento.nome
                  }).</p>
                  <p>Após a confirmação de pagamento, você receberá seu voucher através do seu E-mail e do seu whatsapp cadastrado em nosso sistema.</p>
                  <p>Desde já, agradecemos pela sua preferência !!!</p>
                </div>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <div style="font-size: 0.875rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">DADOS DE PAGAMENTO</h2>
                  <p>CHAVE PIX (E-MAIL)</p>
                  <strong>${dadosPagamento.pix}</strong>
                  <p>Setor financeiro: <strong>${
                    dadosPagamento.nome_setor_financeiro
                  }</strong></p>
                                      <p>Sede localizada em Foz do Iguaçu, PR</p>
                    <br />
                    <strong>Após a finalizar o pagamento, nos envie o comprovante para facilitar o recebimento do seu voucher.</strong>
                  </div>

                  <div style="display: flex; flex-wrap: nowrap; justify-content: center; gap: 1rem; margin-top: 2rem;">
                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.5rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/Bank_novo-removebg-preview_zqkyp9.png"
                          alt="Banco" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTO RECEBIDO DIRETAMENTE PARA INSTITUIÇÃO EM NOME DO NOSSO HOTEL</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/pix-removebg-preview_dvrvtp.png"
                          alt="PIX" style="width: 45px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTOS VIA PIX  TEM RECEBIMENTO DE VOUCHER IMEDIATO</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/cart%C3%A3o_novo-removebg-preview_b6ghv4.png"
                          alt="Cartão" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGUE COM CARTÃO EM ATÉ 12X</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/reserva_novo-removebg-preview_obxaqm.png"
                          alt="Reserva" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">RECEBA A SUA RESERVA APÓS A CONFIRMAÇÃO DE  PAGAMENTO</p>
                    </div>
                  </div>
                </div>
              </div>
            `;
              break;
            case "HOT_BEACH_RESORT":
              dadosPagamento = await prisma.dadosPagamento.findUnique({
                where: { hotel: "HOT_BEACH_RESORT" },
                select: { nome: true, pix: true, nome_setor_financeiro: true }
              });

              if (!dadosPagamento) {
                return reply.status(400).send({
                  message:
                    "Dados de pagamento não encontrados para o HOT_BEACH_RESORT"
                });
              }

              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0 auto; background-color: #ffffff; padding: 0;">
              <div style="width: 100%; height: 80px; min-height: 80px; max-height: 110px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/TITLE_p7jnhl-removebg-preview_y2olxr.png'); background-size: 100% 100%; background-position: center; background-repeat: no-repeat;"></div>

              <div style="width: 100%; text-align: center; padding: 0;">
                <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/RESERVA-remove_klucan.png"
                    alt="Recepção Hot Beach"
                    style="width: 100%; height: auto; border-radius: 0; display: block;" />
              </div>

              <div style="padding: 1rem;">
                <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600; margin: 0;">Olá, ${
                  searchReserva?.cotacao?.nomeUsuario || "Hóspede"
                }</h2>

                <div style="margin-top: 1rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">Recebemos o seu pedido de reserva com as seguintes informações:</h2>
                  <div style="font-size: 1rem; font-weight: 500; margin-top: 1rem;">
                    <p>Quantidade Quartos: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.quantidadeDeQuartos
                    }</span></p>
                    <p>Suíte: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.suite || 1
                    }</span></p>
                    <p>Hóspedes: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.adultos +
                      searchReserva?.cotacao?.criancas
                    }</span></p>
                    <p>Pensão: <span style="color: #01245e;">${
                      searchReserva.opcao === "precoCafeDaManha"
                        ? "Café da Manhã"
                        : searchReserva.opcao === "precoCafeEJantar"
                        ? "Café e Jantar"
                        : "Pensão Completa"
                    }</span></p>
                    <p>Adicional: <span style="color: #01245e;">${
                      searchReserva?.adicional || "Nenhum"
                    }</span></p>
                    <p>Check-in: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.checkIn
                    }</span></p>
                    <p>Check-out: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.checkOut
                    }</span></p>
                    <br />
                    <p>Valor Hospedagem: <span style="color: #01245e;">R$ ${(
                      valorBase *
                      (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                    ).toFixed(2)} (sem taxas)</span></p>
                    <p>Adicional: <span style="color: #01245e;">R$ ${
                      searchReserva.valorAdicional?.toFixed(2) || "00,00"
                    }</span></p>
                  </div>
                </div>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">INFORMAÇÕES DE PAGAMENTO</h2>
                <p>Entendemos que a segurança e a tranquilidade durante a sua reserva são fundamentais. Por isso, quero garantir que o processo de pagamento é <strong>totalmente seguro</strong> e simples.</p>
                <p>Utilizamos plataformas de pagamento <strong>criptografadas</strong> e <strong>confiáveis</strong>, como [PIX/Cartão de Crédito/Boleto], para que seus dados fiquem protegidos a todo momento. Além disso, a sua <strong>reserva será confirmada imediatamente</strong> após o pagamento, e você receberá um <strong>voucher exclusivo</strong> com todos os detalhes da sua estadia.</p>
                <p>O Hot Beach Resorts é um lugar incrível, e queremos que sua experiência seja perfeita do início ao fim. Estamos aqui para garantir que tudo ocorra de forma <strong>rápida, segura</strong> e <strong>sem complicações.</strong></p>
                <p>Se você tiver qualquer dúvida ou precisar de assistência durante o processo de pagamento, estarei à disposição para ajudar. 😊</p>
                <p>Fique tranquilo, sua reserva está segura conosco!</p>
                <p>Após a confirmação de pagamento, você receberá seu voucher através do seu E-mail e do seu whatsapp cadastrado em nosso sistema.</p>
                <p>Desde já, agradecemos pela sua preferência !!!</p>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <div style="font-size: 0.875rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">DADOS DE PAGAMENTO</h2>
                  <p>CHAVE PIX (E-MAIL)</p>
                  <strong>${dadosPagamento.pix}</strong>
                  <p>Setor financeiro: <strong>${
                    dadosPagamento.nome_setor_financeiro
                  }</strong></p>
                  <br />
                  <p>* Sede localizada em Avenida Governador Adhemar Pereira de Barros, 1260, Olímpia - São Paulo</p>

                  <strong>Após finalizar o pagamento, o seu voucher estará disponível para ser visualizado no seu e-mail, whatsapp e nosso site.</strong>
                </div>

              <div style="display: flex; flex-wrap: nowrap; justify-content: center; gap: 1rem; margin-top: 2rem;">
                  <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.5rem;">
                    <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/Bank_novo-removebg-preview_zqkyp9.png"
                        alt="Banco" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                    <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTO RECEBIDO DIRETAMENTE PARA INSTITUIÇÃO EM NOME DO NOSSO HOTEL</p>
                  </div>

                  <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                    <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/pix-removebg-preview_dvrvtp.png"
                        alt="PIX" style="width: 45px; height: 30px; margin-bottom: 6px;" />
                    <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTOS VIA PIX  TEM RECEBIMENTO DE VOUCHER IMEDIATO</p>
                  </div>

                  <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                    <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/cart%C3%A3o_novo-removebg-preview_b6ghv4.png"
                        alt="Cartão" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                    <p style="font-size: 0.55rem; color: #01245e;">PAGUE COM CARTÃO EM ATÉ 12X</p>
                  </div>

                  <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                    <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/reserva_novo-removebg-preview_obxaqm.png"
                        alt="Reserva" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                    <p style="font-size: 0.55rem; color: #01245e;">RECEBA A SUA RESERVA APÓS A CONFIRMAÇÃO DE  PAGAMENTO</p>
                  </div>
                </div>
              </div>
            </div>
          `;
              break;
            case "HOT_BEACH_SUITE":
              dadosPagamento = await prisma.dadosPagamento.findUnique({
                where: { hotel: "HOT_BEACH_RESORT" },
                select: { nome: true, pix: true, nome_setor_financeiro: true }
              });

              if (!dadosPagamento) {
                return reply.status(400).send({
                  message:
                    "Dados de pagamento não encontrados para o HOT_BEACH_RESORT"
                });
              }

              emailBody = `
            <div style="font-family: Sans-serif; max-width: 600px; margin:0 auto; background-color: #ffffff; padding: 0;">
              <div style="width: 100%; height: 80px; min-height: 80px; max-height: 110px; background-image: url('https://res.cloudinary.com/dumcjx5d8/image/upload/TITLE_p7jnhl-removebg-preview_y2olxr.png'); background-size: 100% 100%; background-position: center; background-repeat: no-repeat;"></div>

              <div style="width: 100%; text-align: center; padding: 0;">
                <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/RESERVA-remove_klucan.png"
                    alt="Recepção Hot Beach"
                    style="width: 100%; height: auto; border-radius: 0; display: block;" />
              </div>

              <div style="padding: 1rem;">
                <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600; margin: 0;">Olá, ${
                  searchReserva?.cotacao?.nomeUsuario || "Hóspede"
                }</h2>

                <div style="margin-top: 1rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">Recebemos o seu pedido de reserva com as seguintes informações:</h2>
                  <div style="font-size: 1rem; font-weight: 500; margin-top: 1rem;">
                    <p>Quantidade Quartos: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.quantidadeDeQuartos
                    }</span></p>
                    <p>Suíte: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.suite || 1
                    }</span></p>
                    <p>Hóspedes: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.adultos +
                      searchReserva?.cotacao?.criancas
                    }</span></p>
                    <p>Pensão: <span style="color: #01245e;">${
                      searchReserva.opcao === "precoCafeDaManha"
                        ? "Café da Manhã"
                        : searchReserva.opcao === "precoCafeEJantar"
                        ? "Café e Jantar"
                        : "Pensão Completa"
                    }</span></p>
                    <p>Adicional: <span style="color: #01245e;">${
                      searchReserva?.adicional || "Nenhum"
                    }</span></p>
                    <p>Check-in: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.checkIn
                    }</span></p>
                    <p>Check-out: <span style="color: #01245e;">${
                      searchReserva?.cotacao?.checkOut
                    }</span></p>
                    <br />
                    <p>Valor Hospedagem: <span style="color: #01245e;">R$ ${(
                      valorBase *
                      (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                    ).toFixed(2)} (sem taxas)</span></p>
                    <p>Adicional: <span style="color: #01245e;">R$ ${
                      searchReserva.valorAdicional?.toFixed(2) || "00,00"
                    }</span></p>
                  </div>
                </div>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">INFORMAÇÕES DE PAGAMENTO</h2>
                <p>Entendemos que a segurança e a tranquilidade durante a sua reserva são fundamentais. Por isso, quero garantir que o processo de pagamento é <strong>totalmente seguro</strong> e simples.</p>
                <p>Utilizamos plataformas de pagamento <strong>criptografadas</strong> e <strong>confiáveis</strong>, como [PIX/Cartão de Crédito/Boleto], para que seus dados fiquem protegidos a todo momento. Além disso, a sua <strong>reserva será confirmada imediatamente</strong> após o pagamento, e você receberá um <strong>voucher exclusivo</strong> com todos os detalhes da sua estadia.</p>
                <p>O Hot Beach Suites é um lugar incrível, e queremos que sua experiência seja perfeita do início ao fim. Estamos aqui para garantir que tudo ocorra de forma <strong>rápida, segura</strong> e <strong>sem complicações.</strong></p>
                <p>Se você tiver qualquer dúvida ou precisar de assistência durante o processo de pagamento, estarei à disposição para ajudar. 😊</p>
                <p>Fique tranquilo, sua reserva está segura conosco!</p>
                <p>Após a confirmação de pagamento, você receberá seu voucher através do seu E-mail e do seu whatsapp cadastrado em nosso sistema.</p>
                <p>Desde já, agradecemos pela sua preferência !!!</p>

                <div style="text-align: center; margin: 2rem 0;">
                  <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/divisor-removebg-preview_ydqaon.png"
                      alt="Separador"
                      style="width: 300px; height: 20px;" />
                </div>

                <div style="font-size: 0.875rem;">
                  <h2 style="font-size: 1.125rem; color: #01245e; font-weight: 600;">DADOS DE PAGAMENTO</h2>
                  <p>CHAVE PIX (E-MAIL)</p>
                  <strong>${dadosPagamento.pix}</strong>
                  <p>Setor financeiro: <strong>${
                    dadosPagamento.nome_setor_financeiro
                  }</strong></p>
                  <br />
                  <p>* Sede localizada em Avenida Governador Adhemar Pereira de Barros, 1260, Olímpia - São Paulo</p>

                  <strong>Após finalizar o pagamento, o seu voucher estará disponível para ser visualizado no seu e-mail, whatsapp e nosso site.</strong>
                </div>

                <div style="display: flex; flex-wrap: nowrap; justify-content: center; gap: 1rem; margin-top: 2rem;">
                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.5rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/Bank_novo-removebg-preview_zqkyp9.png"
                          alt="Banco" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTO RECEBIDO DIRETAMENTE PARA INSTITUIÇÃO EM NOME DO NOSSO HOTEL</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/pix-removebg-preview_dvrvtp.png"
                          alt="PIX" style="width: 45px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGAMENTOS VIA PIX  TEM RECEBIMENTO DE VOUCHER IMEDIATO</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/cart%C3%A3o_novo-removebg-preview_b6ghv4.png"
                          alt="Cartão" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">PAGUE COM CARTÃO EM ATÉ 12X</p>
                    </div>

                    <div style="width: 150px; height: 90px; text-align: center; padding: 0.8rem; border: 2px solid #01245e; border-radius: 0.55rem;">
                      <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/reserva_novo-removebg-preview_obxaqm.png"
                          alt="Reserva" style="width: 30px; height: 30px; margin-bottom: 6px;" />
                      <p style="font-size: 0.55rem; color: #01245e;">RECEBA A SUA RESERVA APÓS A CONFIRMAÇÃO DE  PAGAMENTO</p>
                    </div>
                  </div>
              </div>
            </div>
          `;
              break;
            case "JAPARATINGA":
              dadosPagamento = await prisma.dadosPagamento.findUnique({
                where: { hotel: "JAPARATINGA" },
                select: { nome: true, pix: true, nome_setor_financeiro: true }
              });

              if (!dadosPagamento) {
                return reply.status(400).send({
                  message:
                    "Dados de pagamento não encontrados para o JAPARATINGA"
                });
              }

              const suiteRaw = searchReserva?.cotacao?.suite?.toUpperCase?.()?.trim() ?? "";
              const suiteDisplay =
                suiteRaw === "SMART"
                  ? "Smart"
                  : suiteRaw === "STANDARD"
                    ? "Standard"
                    : suiteRaw === "GARDEN SUITE"
                      ? "Garden Suite"
                      : suiteRaw === "GARDEN EXCLUSIVE"
                        ? "Garden Exclusive"
                        : searchReserva?.cotacao?.suite ?? "-";

              emailBody = `
              <!doctype html>
              <html lang="pt-BR">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1" />
                  <title>Reserva Japaratinga</title>
                </head>
                <body style="margin:0;padding:0;background:#f5f7fa;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f5f7fa;">
                    <tr>
                      <td align="center" style="padding:20px 12px;">
                        <!-- Container 600px -->
                        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
                          style="width:600px;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;">

                          <!-- Header -->
                          <tr>
                            <td style="padding:0;">
                              <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/C%C3%B3pia_De_C%C3%B3pia_De_01245E_-_1_1_qarflf.png"
                                alt="Japaratinga Header" width="600"
                                style="width:100%;max-width:600px;height:auto;display:block;" />
                            </td>
                          </tr>

                          <!-- Imagem Recepção -->
                          <tr>
                            <td style="padding:8px 0 0 0;">
                              <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/reserva_badipw.jpg"
                                alt="Recepção Japaratinga" width="600"
                                style="width:100%;max-width:600px;height:150px;display:block;border-radius:14px;" />
                            </td>
                          </tr>

                          <!-- Saudação -->
                          <tr>
                            <td style="padding:16px 20px 0 20px;">
                              <h2 style="font-family:sans-serif;font-size:1.125rem;color:#1F6890;font-weight:600;margin:0;">Olá, ${
                                searchReserva?.cotacao?.nomeUsuario || "Hóspede"
                              }</h2>
                            </td>
                          </tr>

                          <!-- Informações da Reserva -->
                          <tr>
                            <td style="padding:16px 20px 0 20px;">
                              <h2 style="font-family:sans-serif;font-size:1.125rem;color:#1F6890;font-weight:600;margin:0 0 12px 0;">Recebemos o seu pedido de reserva com as seguintes informações:</h2>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Quantidade Quartos: <span style="color:#1F6890;">${
                                searchReserva?.cotacao?.quantidadeDeQuartos
                              }</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Suíte: <span style="color:#1F6890;">${suiteDisplay}</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Hóspedes: <span style="color:#1F6890;">${
                                searchReserva?.cotacao?.adultos +
                                searchReserva?.cotacao?.criancas
                              }</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Pensão: <span style="color:#1F6890;">All Inclusive</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Adicional: <span style="color:#1F6890;">${
                                searchReserva?.adicional || "Nenhum"
                              }</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Check-in: <span style="color:#1F6890;">${
                                searchReserva?.cotacao?.checkIn
                              }</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Check-out: <span style="color:#1F6890;">${
                                searchReserva?.cotacao?.checkOut
                              }</span></p>
                              <br />
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Valor Hospedagem: <span style="color:#1F6890;">R$ ${(
                                valorBase *
                                (1 - searchReserva.cotacao.porcentagemDesconto / 100)
                              ).toFixed(2)} (sem taxas)</span></p>
                              <p style="font-family:sans-serif;font-size:1rem;font-weight:500;margin:4px 0;">Adicional: <span style="color:#1F6890;">R$ ${
                                searchReserva.valorAdicional?.toFixed(2) || "00,00"
                              }</span></p>
                            </td>
                          </tr>

                          <!-- Botão RESERVAR AGORA 1 -->
                          <tr>
                            <td align="center" style="padding:20px 20px;">
                              <a href="${searchReserva.checkoutUrl}" target="_blank"
                                style="display:inline-block;padding:10px 22px;background-color:#ffffff;color:#1F6890;font-size:0.95rem;font-weight:600;font-family:sans-serif;text-decoration:none;border:2px solid #1F6890;border-radius:999px;line-height:1;mso-padding-alt:0;">
                                RESERVAR AGORA
                              </a>
                            </td>
                          </tr>

                          <!-- Informações de Pagamento -->
                          <tr>
                            <td style="padding:0 20px;">
                              <h2 style="font-family:sans-serif;font-size:1.125rem;color:#01245e;font-weight:600;text-align:justify;margin:0 0 8px 0;">INFORMAÇÕES DE PAGAMENTO</h2>
                              <p style="font-family:sans-serif;font-size:0.95rem;line-height:1.6;margin:0 0 16px 0;">Prezamos pela sua segurança e tranquilidade em todas as etapas da sua reserva. Por isso, informamos que o pagamento da sua hospedagem será realizado através do nosso checkout de pagamentos, um ambiente 100% seguro, criptografado e confiável, desenvolvido para proteger seus dados em todo o processo.<br /><br />Após a confirmação do pagamento, sua reserva será confirmada automaticamente, e você receberá o voucher oficial tanto no seu e-mail quanto no WhatsApp cadastrado em nosso sistema.<br /><br />Caso tenha qualquer dúvida durante o processo, nossa equipe está à disposição para te auxiliar.<br /><br />Desde já, agradecemos pela confiança e preferência.<br /><br />Atenciosamente,<br />Japaratinga Lounge Resort</p>
                            </td>
                          </tr>

                          <!-- Finalize sua Reserva -->
                          <tr>
                            <td style="padding:0 20px 8px 20px;">
                              <h2 style="font-family:sans-serif;font-size:1.125rem;color:#01245e;font-weight:600;margin:0 0 8px 0;">FINALIZE SUA RESERVA</h2>
                              <p style="font-family:sans-serif;font-size:0.95rem;margin:4px 0;"><strong>1 Acesse o Nosso Site</strong></p>
                              <p style="font-family:sans-serif;font-size:0.95rem;margin:4px 0;"><strong>2 Confirme as Informações</strong></p>
                              <p style="font-family:sans-serif;font-size:0.95rem;margin:4px 0;"><strong>3 Finalize o Pagamento</strong></p>
                              <p style="font-family:sans-serif;font-size:0.95rem;margin:4px 0;"><strong>4 Receba seu Voucher</strong></p>
                            </td>
                          </tr>

                          <!-- Botão RESERVAR AGORA 2 -->
                          <tr>
                            <td align="center" style="padding:12px 20px 20px 20px;">
                              <a href="${searchReserva.checkoutUrl}" target="_blank"
                                style="display:inline-block;padding:10px 22px;background-color:#ffffff;color:#1F6890;font-size:0.95rem;font-weight:600;font-family:sans-serif;text-decoration:none;border:2px solid #1F6890;border-radius:999px;line-height:1;mso-padding-alt:0;">
                                RESERVAR AGORA
                              </a>
                            </td>
                          </tr>

                          <!-- Footer -->
                          <tr>
                            <td style="padding:0;">
                              <img src="https://res.cloudinary.com/dumcjx5d8/image/upload/footer_sy92do.png"
                                alt="Footer" width="600"
                                style="width:100%;max-width:600px;height:auto;display:block;" />
                            </td>
                          </tr>

                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
              </html>
          `;
              break;
          }

          let emailConfigHotel: Hotel;

          if (searchReserva.cotacao.hotel === "MABU_THERMAS") {
            emailConfigHotel = "MABU_THERMAS";
          } else if (searchReserva.cotacao.hotel === "JAPARATINGA") {
            emailConfigHotel = "JAPARATINGA";
          } else {
            emailConfigHotel = "HOT_BEACH_RESORT";
          }

          const searchEmailConfig = await prisma.configuracaoEmail.findFirst({
            where: {
              hotel: emailConfigHotel
            },
            select: {
              email: true,
              nome: true
            }
          });

          if (!searchEmailConfig) {
            throw new Error("Configuração de e-mail não encontrada");
          }

          // Personalizar título baseado no hotel
          let personalizedTitle: string;
          switch (searchReserva.cotacao.hotel) {
            case "MABU_THERMAS":
              personalizedTitle = "HOTEL MABU THERMAS - RESERVA";
              break;
            case "HOT_BEACH_RESORT":
              personalizedTitle = "HOTEL HOT BEACH RESORT - RESERVA";
              break;
            case "HOT_BEACH_SUITE":
              personalizedTitle = "HOTEL HOT BEACH SUITES - RESERVA";
              break;
            case "JAPARATINGA":
              personalizedTitle = "HOTEL JAPARATINGA - RESERVA";
              break;
            default:
              personalizedTitle = title;
          }

          await sendEmailWithRetry(
            {
              from: {
                name: searchEmailConfig.nome,
                address: searchEmailConfig.email || "noreply@mabu.com"
              },
              to: [email],
              subject: personalizedTitle,
              html: emailBody,
              attachments
            },
            3,
            emailConfigHotel
          );

          return reply
            .status(200)
            .send({ message: "Arquivos enviados com sucesso" });
        } catch (emailError) {
          console.error("Erro ao enviar e-mail:", emailError);
          return reply.status(500).send({ message: "Erro ao enviar e-mail" });
        }
      } catch (error) {
        console.error("Erro ao processar arquivos:", error);
        return reply.status(500).send({ message: "Erro interno do servidor" });
      }
    }
  );
}
