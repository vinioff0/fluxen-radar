import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/components/landing/links";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Termos de uso — Fluxen Radar",
};

// Texto-base. Revise com um advogado antes de publicar.
export default function TermosPage() {
  return (
    <LegalPage title="Termos de uso">
      <p>
        Estes termos regem o uso do Fluxen Radar (“Radar”), serviço oferecido por <strong>Fluxen</strong> (“nós”). Ao criar uma conta ou usar o Radar, você concorda com estes termos e com a{" "}
        <Link href="/privacidade">Política de privacidade</Link>.
      </p>

      <h2>1. O que é o Radar</h2>
      <p>
        O Radar é uma ferramenta de prospecção. Você escolhe uma cidade e um segmento, e o Radar consulta empresas no Google
        Maps, indica quais têm mais chance de precisar do serviço do usuário (por exemplo, sem site cadastrado ou com poucas
        avaliações), permite salvar leads e ajuda a escrever a primeira mensagem de contato,
        com inteligência artificial ou com modelos prontos.
      </p>
      <p>
        O Radar <strong>não envia mensagens por você</strong>. Ele abre o WhatsApp com o texto pronto e o envio é sempre
        feito por você, pelo seu próprio número.
      </p>

      <h2>2. Conta</h2>
      <ul>
        <li>Você precisa informar um e-mail válido e manter sua senha em sigilo.</li>
        <li>A conta é pessoal. Você é responsável pelo que for feito com ela.</li>
        <li>Você deve ter 18 anos ou mais, ou capacidade legal para contratar.</li>
      </ul>

      <h2>3. Uso aceitável</h2>
      <p>Ao usar o Radar, você se compromete a:</p>
      <ul>
        <li>contatar as empresas de forma individual, respeitosa e relacionada ao seu trabalho;</li>
        <li>não fazer envio em massa, spam ou qualquer prática que viole as regras do WhatsApp ou de outros canais;</li>
        <li>respeitar quem pedir para não ser mais contatado;</li>
        <li>
          não copiar, guardar em massa, revender ou redistribuir dados de empresas obtidos pelo Radar, nem tentar burlar os
          limites técnicos do serviço;
        </li>
        <li>cumprir a Lei Geral de Proteção de Dados (LGPD) e o Código de Defesa do Consumidor ao tratar os contatos.</li>
      </ul>
      <p>Podemos suspender contas que descumpram estas regras.</p>

      <h2>4. Dados de terceiros: Google Maps e IA</h2>
      <ul>
        <li>
          As informações das empresas vêm do Google Maps e são exibidas conforme os termos do Google. Guardamos apenas o
          identificador do Google (place_id) dos leads que você salva; nome, telefone e endereço são consultados de novo ao
          exibir.
        </li>
        <li>
          “Sem site” significa que nenhum site está cadastrado no Google para aquela empresa. A informação pode estar
          desatualizada: confirme antes de abordar.
        </li>
        <li>
          As mensagens com IA são geradas por um provedor de inteligência artificial a partir do nome, segmento e bairro da
          empresa e do que você vende. Revise o texto antes de enviar: você é responsável pelo que envia.
        </li>
      </ul>

      <h2>5. Planos e limites</h2>
      <p>O Radar tem um plano grátis e planos pagos. Os limites atuais são:</p>
      <ul>
        <li>
          <strong>Grátis:</strong> 5 buscas por mês, 3 mensagens com IA no total e até 20 leads salvos.
        </li>
        <li>
          <strong>Essencial:</strong> 60 buscas e 100 mensagens com IA por mês, leads sem limite.
        </li>
        <li>
          <strong>Pro:</strong> 150 buscas e 400 mensagens com IA por mês, leads sem limite.
        </li>
      </ul>
      <p>
        Uma busca é a escolha de uma cidade e de um segmento e traz até 20 empresas; “Carregar mais” conta outra busca. Os
        contadores mensais voltam a zero no primeiro dia de cada mês (horário de Brasília). Mensagens prontas não têm limite.
      </p>
      <p>
        <strong>Preço de lançamento:</strong> quem assina mantém o valor contratado enquanto a assinatura continuar ativa, sem
        interrupção. Podemos alterar preços e limites para novas assinaturas, com aviso prévio por e-mail.
      </p>

      <h2>6. Pagamento, renovação e cancelamento</h2>
      <ul>
        <li>Os planos pagos são cobrados de forma antecipada, por meio da Stripe, no cartão de crédito ou no Pix.</li>
        <li>
          No cartão, a assinatura renova sozinha a cada mês ou ano, no mesmo cartão, até você cancelar. O recibo de cada
          cobrança é enviado para o seu e-mail.
        </li>
        <li>
          No Pix, cada pagamento libera 30 dias (mensal) ou 1 ano (anual) e não renova sozinho. Pagar de novo antes do fim
          soma o novo período ao que falta.
        </li>
        <li>
          Troca de plano no cartão: para um plano maior, ou do mensal para o anual, a mudança vale na hora e você paga só a
          diferença proporcional ao tempo que falta. Para um plano menor, ou do anual para o mensal, a mudança vale no fim do
          período já pago, e você pode desfazê-la até lá.
        </li>
        <li>
          Troca de plano no Pix: para um plano maior, ou do mensal para o anual, o valor dos dias inteiros que faltam do plano
          atual vira desconto no novo Pix, e o novo período começa no dia do pagamento. Para um plano menor, você continua no
          plano atual até o fim do período pago e depois assina o plano menor. O desconto não é devolvido em dinheiro.
        </li>
        <li>Antes de qualquer troca, o Radar mostra o valor e a data em que ela vale.</li>
        <li>
          Você pode cancelar a renovação do cartão a qualquer momento, sem multa, na página Planos. O acesso continua até o fim
          do período já pago, e você pode manter a assinatura até essa data, sem nova cobrança.
        </li>
        <li>
          Você pode trocar o cartão da assinatura a qualquer momento, em Conta e pagamentos. A troca é feita numa página segura
          da Stripe; o Radar não vê nem guarda os dados do cartão.
        </li>
        <li>Não há reembolso proporcional de períodos já iniciados, salvo o previsto em lei.</li>
        <li>
          Se você contratou pela internet, pode desistir em até 7 dias da contratação e receber o valor pago de volta (direito
          de arrependimento, art. 49 do Código de Defesa do Consumidor).
        </li>
        <li>
          Se a cobrança do cartão não passar, a Stripe tenta de novo nos dias seguintes e o plano continua por pelo menos 3 dias
          depois do vencimento. Ao atualizar o cartão, a cobrança pendente é feita na hora. Se a cobrança não for feita, a conta
          volta ao plano grátis, sem perder os leads salvos.
        </li>
      </ul>

      <h2>7. Disponibilidade e responsabilidade</h2>
      <p>
        Trabalhamos para manter o Radar disponível, mas ele depende de serviços de terceiros (Google, provedor de IA,
        hospedagem) e pode passar por interrupções. O Radar é uma ferramenta de apoio: não garantimos que as empresas
        encontradas virem clientes nem que os dados do Google estejam completos ou corretos.
      </p>

      <h2>8. Encerramento da conta</h2>
      <p>
        Você pode pedir a exclusão da conta pelo e-mail de contato. Seus leads, anotações e perfil serão apagados, exceto o
        que precisarmos guardar por obrigação legal.
      </p>

      <h2>9. Mudanças nestes termos</h2>
      <p>
        Podemos atualizar estes termos. Mudanças relevantes serão avisadas por e-mail ou dentro do Radar com antecedência
        razoável.
      </p>

      <h2>10. Contato e foro</h2>
      <p>
        Dúvidas: <strong>{CONTACT_EMAIL}</strong>. Fica eleito o foro do domicílio do consumidor para resolver questões
        relacionadas a estes termos.
      </p>
    </LegalPage>
  );
}
