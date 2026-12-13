# Histórico da edição desktop

## 1.4.0

- Novo: marque **Aluna** e o certificado sai com "Confere à aluna,". Vale na
  emissão individual, em cada linha do lote e na coluna `genero` da planilha.
- O Histórico filtra por Aluno ou Aluna. Certificados emitidos antes aparecem
  só em "Todos".
- Faça backup antes: depois desta atualização, uma versão anterior não consegue
  mais emitir sobre o mesmo histórico.


## 1.3.0

- Ao abrir, o aplicativo avisa quando há versão nova e, com a sua aprovação,
  baixa, confere e instala, preservando `data/` e `exports/`.
- Quem usa a 1.2.0 ou anterior precisa atualizar à mão uma última vez.


## 1.2.0

- Configurações permite trocar a assinatura do certificado (PNG ou JPG), com
  brilho, contraste, posição e prévia. O tamanho é fixo e o fundo branco fica
  transparente. A assinatura original pode ser restaurada.
- A assinatura enviada fica no banco: entra no backup e segue na importação.
- Os campos de data mostram sempre dia/mês/ano, e o nome do backup usa
  dia-mês-ano.

## 1.1.0

- O Histórico permite excluir um certificado, com confirmação, ou todo o
  histórico, com aviso e confirmação digitando `sim`.
- A exclusão não pode ser desfeita. As configurações são preservadas.
- Na primeira abertura, o aplicativo oferece importar o histórico da pasta de
  uma versão anterior, sem alterar essa pasta.

## 1.0.1

- Removidos os filetes pretos entre a ponteira vermelha e as bordas brancas nos
  oito modelos de faixa preta. As marcações de grau foram preservadas.
- A arte corrigida aparece em novas prévias e emissões. Certificados já salvos
  mantêm o PDF original e só recebem a nova arte se forem reemitidos.

A arte foi conferida nas oito variações. A interface foi exercitada no Linux e
o motor Windows embarcado foi testado via Wine. A abertura em Windows nativo e
a impressão física ainda precisam de aceite no computador de destino.

## 1.0.0

- Primeira versão portátil para Windows 10/11 x64, com janela própria e uso
  offline. A distribuição inclui Python e Chromium.
- Preserva a identidade Pagels e os 23 modelos, com emissão individual e em lote,
  prévia, importação de planilhas, histórico, impressão e backup.
- Guarda os dados ao lado do executável, na pasta `data/`. Para atualizar,
  siga o [guia da edição Windows](../docs/windows-portable.md#dados-e-operação).
