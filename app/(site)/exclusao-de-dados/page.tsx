import type { Metadata } from 'next';
import { MARCA } from '../_conteudo';

export const metadata: Metadata = { title: 'Exclusão de dados' };

// Página exigida pela Meta ("Instruções para exclusão de dados", Configurações do app → Básico).
// REVISAR COM ADVOGADO (versão 08/12/2026 escrita pela IA).
export default function ExclusaoDeDados() {
  return (
    <section className="s-secao">
      <div className="s-container">
        <p className="s-sobretitulo">Versão de 08/12/2026</p>
        <h1 className="s-titulo-xl mt-3">Exclusão de dados</h1>
        <div className="s-prosa mt-10">
          <p>Você pode pedir a exclusão dos seus dados da ATENA SOLUTION a qualquer momento, inclusive dos dados recebidos pelo login do Facebook e pela conexão com o WhatsApp.</p>
          <h2>Se você é uma empresa cliente da Atena</h2>
          <ol>
            <li>Para parar de receber e enviar mensagens: no painel, vá em <strong>Atendimento → WhatsApp → Desconectar</strong>. O token de acesso da Meta é apagado na hora.</li>
            <li>Para apagar a conta inteira (empresa, equipe, contatos, conversas, agenda, gravações e imagens): mande um e-mail para <a href={`mailto:${MARCA.emailContato}`}>{MARCA.emailContato}</a> com o assunto <strong>“Excluir meus dados”</strong>, a partir do e-mail do dono da conta.</li>
            <li>Também dá pra tirar o acesso da Atena pelo Facebook: <strong>Configurações → Integrações comerciais → ATENA SOLUTION → Remover</strong>.</li>
          </ol>
          <h2>Se você conversou com uma empresa que usa a Atena</h2>
          <p>Os seus dados (nome de perfil, telefone e mensagens) pertencem à empresa com quem você conversou. Peça a exclusão a ela. Se preferir, escreva para <a href={`mailto:${MARCA.emailContato}`}>{MARCA.emailContato}</a> informando o seu número e o nome da empresa, e nós encaminhamos e ajudamos a apagar.</p>
          <h2>Prazo</h2>
          <p>Confirmamos o pedido em até 2 dias úteis e concluímos a exclusão em até 15 dias, guardando apenas o que a lei obriga (como dados fiscais de pagamento). Você recebe a confirmação por e-mail.</p>
        </div>
      </div>
    </section>
  );
}
