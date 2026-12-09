import type { Metadata } from 'next';
import { MARCA } from '../_conteudo';

export const metadata: Metadata = { title: 'Política de Privacidade (LGPD)' };

// REVISAR COM ADVOGADO / encarregado de dados (versão 08/12/2026 escrita pela IA).
export default function Privacidade() {
  return (
    <section className="s-secao">
      <div className="s-container">
        <p className="s-sobretitulo">Versão de 08/12/2026</p>
        <h1 className="s-titulo-xl mt-3">Privacidade</h1>
        <div className="s-prosa mt-10">
          <p>Esta política explica como a ATENA SOLUTION trata dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018). A Atena é operada por {MARCA.razaoSocial}, CNPJ {MARCA.cnpj}.</p>
          <h2>1. Quem é quem</h2>
          <ul>
            <li><strong>Dados da sua empresa e da sua equipe</strong> (cadastro, login, pagamento): a Atena é a <em>controladora</em>.</li>
            <li><strong>Dados dos seus clientes</strong> (conversas de WhatsApp, contatos, agendamentos, gravações de reuniões): a sua empresa é a <em>controladora</em> e a Atena é a <em>operadora</em>, tratando os dados só para prestar o serviço contratado.</li>
          </ul>
          <h2>2. Quais dados</h2>
          <ul>
            <li>Cadastro: nome, e-mail, telefone, CPF/CNPJ (para cobrança), dados da empresa.</li>
            <li>Uso da plataforma: registros de acesso, ações realizadas, uso de créditos.</li>
            <li>Conteúdo que você ou seus clientes enviam: mensagens, áudios, imagens, gravações e transcrições.</li>
          </ul>
          <h2>3. Para quê</h2>
          <ul>
            <li>Prestar o serviço (responder clientes, agendar, analisar reuniões, gerar imagens).</li>
            <li>Cobrança e emissão de notas.</li>
            <li>Segurança, prevenção a fraudes e suporte.</li>
            <li>Melhorar o produto com dados agregados. <strong>Não usamos o conteúdo dos seus clientes para treinar modelos de IA.</strong></li>
          </ul>
          <h2>4. Com quem compartilhamos</h2>
          <p>Apenas com fornecedores necessários para o serviço, sob contrato: hospedagem e banco de dados (Google Cloud / Firebase, Vercel), provedores de IA (Anthropic, Google), WhatsApp (Meta) e cobrança (Perfect Pay). Alguns ficam fora do Brasil; nesses casos, exigimos garantias adequadas de proteção.</p>
          <h2>5. Dados do WhatsApp e da Meta</h2>
          <p>Quando a sua empresa conecta o WhatsApp pelo botão da Meta, recebemos e guardamos: o identificador da conta do WhatsApp Business e do número, o nome e o número exibidos, um token de acesso (guardado cifrado, que só o servidor usa), as mensagens trocadas com os seus clientes (texto, áudio e imagem), o nome de perfil e o telefone de quem conversa com a sua empresa e, se você usa o app WhatsApp Business no celular, os contatos e o histórico que a Meta permite sincronizar. Usamos esses dados só para mostrar as conversas, responder com a IA, marcar horários e enviar lembretes da sua empresa. Não vendemos nem usamos esses dados para publicidade.</p>
          <h2>6. Isolamento entre empresas</h2>
          <p>Cada empresa só acessa os próprios dados. O acesso da equipe da Atena aos dados de clientes é restrito a suporte e segurança, e registrado.</p>
          <h2>7. Por quanto tempo</h2>
          <p>Enquanto a conta estiver ativa. Após o cancelamento, os dados ficam disponíveis por 90 dias para exportação e depois são apagados, exceto o que a lei mandar guardar (como dados fiscais).</p>
          <h2>8. Seus direitos e exclusão de dados</h2>
          <p>Você pode pedir confirmação, acesso, correção, exportação, anonimização ou exclusão dos dados, e revogar consentimentos. Clientes finais da sua empresa podem exercer esses direitos com a sua empresa, e nós ajudamos no que for preciso. Como pedir a exclusão: veja <a href="/exclusao-de-dados" className="underline">Exclusão de dados</a>.</p>
          <h2>9. Contato</h2>
          <p>Encarregado de dados (DPO): Lincoln Henrique, {MARCA.emailContato}.</p>
        </div>
      </div>
    </section>
  );
}
