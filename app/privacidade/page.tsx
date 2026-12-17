import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/components/landing/links";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de privacidade — Fluxen Radar",
};

// Texto-base. Revise com um advogado antes de publicar.
export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de privacidade">
      <p>
        Esta política explica quais dados pessoais o Fluxen Radar coleta, por que, com quem compartilha e quais são os seus
        direitos, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, “LGPD”).
      </p>

      <h2>1. Quem é o controlador</h2>
      <p>
        <strong>Fluxen</strong>. Contato do encarregado de dados (DPO):{" "}
        <strong>{CONTACT_EMAIL}</strong>.
      </p>

      <h2>2. Dados que coletamos</h2>
      <ul>
        <li>
          <strong>Conta:</strong> e-mail e senha (guardada de forma criptografada pelo nosso provedor de autenticação). Se
          você entrar com o Google, recebemos seu e-mail e nome da conta Google.
        </li>
        <li>
          <strong>Perfil:</strong> o que você vende, seu nome ou empresa para assinar as mensagens e a cidade inicial do Radar.
        </li>
        <li>
          <strong>Uso:</strong> data de cada busca e de cada mensagem gerada com IA, para controlar os limites do plano.
        </li>
        <li>
          <strong>Leads:</strong> o identificador do Google (place_id) das empresas que você salva, o segmento e a cidade da
          busca, o status do contato e as suas anotações.
        </li>
        <li>
          <strong>Assinatura:</strong> plano, ciclo de cobrança, valor, período, forma de pagamento (cartão ou Pix) e os
          códigos do cliente e da assinatura na Stripe. Os dados do cartão e, no Pix, o nome e o CPF ou CNPJ são digitados
          direto nos campos da Stripe, que processa o pagamento; o Radar não recebe nem guarda esses dados.
        </li>
        <li>
          <strong>Dados técnicos:</strong> cookies essenciais para manter você conectado e registros de acesso exigidos pelo
          Marco Civil da Internet.
        </li>
      </ul>
      <p>
        Não guardamos nome, telefone ou endereço das empresas buscadas no Google: essas informações são consultadas na hora e
        exibidas só para você.
      </p>

      <h2>3. Para que usamos e com que base legal</h2>
      <ul>
        <li>
          Criar e manter sua conta, prestar o serviço e controlar os limites do plano: <strong>execução de contrato</strong>{" "}
          (art. 7º, V).
        </li>
        <li>
          Guardar registros de acesso e dados fiscais: <strong>cumprimento de obrigação legal</strong> (art. 7º, II).
        </li>
        <li>
          Segurança, prevenção de abuso e melhoria do Radar: <strong>legítimo interesse</strong> (art. 7º, IX), sempre
          respeitando seus direitos.
        </li>
        <li>
          Enviar novidades e ofertas por e-mail: <strong>consentimento</strong> (art. 7º, I), que você pode retirar a
          qualquer momento.
        </li>
      </ul>

      <h2>4. Com quem compartilhamos</h2>
      <p>Não vendemos seus dados. Compartilhamos apenas o necessário com:</p>
      <ul>
        <li>
          <strong>Supabase:</strong> banco de dados e autenticação.
        </li>
        <li>
          <strong>Google (Google Maps Platform):</strong> recebe a cidade e o segmento de cada busca, e o identificador das
          empresas consultadas.
        </li>
        <li>
          <strong>Anthropic (IA):</strong> recebe o nome, o segmento e o bairro da empresa, o que você vende e o nome para
          assinar, apenas para escrever a mensagem.
        </li>
        <li>
          <strong>Stripe:</strong> processadora de pagamentos. Recebe e-mail, dados do cartão e, no Pix, nome e CPF ou CNPJ,
          para cobrar a assinatura, emitir recibos e prevenir fraudes. A Stripe pode tratar esses dados fora do Brasil, com
          as garantias previstas na LGPD.
        </li>
        <li>
          <strong>Hospedagem:</strong> para manter o site no ar.
        </li>
        <li>Autoridades, quando houver obrigação legal ou ordem judicial.</li>
      </ul>
      <p>
        Alguns desses fornecedores ficam fora do Brasil. Nesses casos, a transferência internacional segue o art. 33 da LGPD,
        com cláusulas contratuais de proteção de dados.
      </p>

      <h2>5. Por quanto tempo guardamos</h2>
      <ul>
        <li>Dados da conta, perfil e leads: enquanto a conta existir.</li>
        <li>Registros de uso do plano: enquanto a conta existir, para conferência de limites e cobranças.</li>
        <li>Registros de acesso: 6 meses (Marco Civil da Internet).</li>
        <li>Dados fiscais de assinaturas: pelo prazo exigido pela legislação tributária.</li>
      </ul>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir, a qualquer momento: confirmação de que tratamos seus dados, acesso, correção, anonimização ou
        exclusão, portabilidade, informação sobre compartilhamentos e revogação do consentimento. Escreva para{" "}
        <strong>{CONTACT_EMAIL}</strong>. Respondemos em até 15 dias. Você também pode reclamar na Autoridade Nacional de
        Proteção de Dados (ANPD).
      </p>

      <h2>7. Dados das empresas prospectadas</h2>
      <p>
        As empresas que aparecem no Radar são informações públicas do Google Maps. Ao salvar um lead e entrar em contato,
        você passa a ser responsável por esse contato: use os dados apenas para uma abordagem comercial individual e respeite
        quem pedir para não ser contatado.
      </p>

      <h2>8. Segurança</h2>
      <p>
        Usamos conexão criptografada (HTTPS), regras de acesso no banco que impedem um usuário de ver dados de outro e chaves
        de acesso aos serviços guardadas apenas no servidor. Se houver um incidente de segurança relevante, avisaremos você e
        a ANPD.
      </p>

      <h2>9. Cookies</h2>
      <p>
        Usamos apenas cookies essenciais para manter sua sessão. Não usamos cookies de publicidade. Se isso mudar, pediremos
        seu consentimento antes.
      </p>

      <h2>10. Mudanças nesta política</h2>
      <p>Podemos atualizar esta política. Mudanças relevantes serão avisadas por e-mail ou dentro do Radar.</p>
    </LegalPage>
  );
}
