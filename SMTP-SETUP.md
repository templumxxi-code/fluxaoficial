# Configuração de E-mail Automático - Fluxa

## 📧 Ativando Notificações por E-mail

O sistema agora suporta envio automático de e-mails para:
- ✉️ **Admin**: Notificação quando um usuário solicita reset de senha
- ✉️ **Usuário**: Senha temporária após admin realizar o reset

## 🔧 Como Configurar

### Pré-requisitos
- Uma conta de e-mail com suporte a SMTP (Gmail, Outlook, SendGrid, etc)
- As credenciais SMTP do seu provedor

### Opção 1: Gmail (Recomendado para Testes)

#### Passo 1: Ativar 2FA na Conta Google
1. Acesse: https://myaccount.google.com/
2. Segurança → Verificação em 2 etapas (ativar)

#### Passo 2: Gerar App Password
1. Acesse: https://myaccount.google.com/apppasswords
2. Selecione: Aplicativo = Mail, Dispositivo = Windows/Mac/Linux
3. Clique "Gerar"
4. **Copie a senha de 16 caracteres**

#### Passo 3: Atualizar .env
```bash
# Abra o arquivo .env (na raiz do projeto) e adicione:

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=seu-email@gmail.com
SMTP_PASS=sua-senha-de-app-password-aqui
EMAIL_FROM=seu-email@gmail.com
ADMIN_EMAIL=seu-email@gmail.com
```

**Exemplo:**
```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=joao@gmail.com
SMTP_PASS=abcd efgh ijkl mnop
EMAIL_FROM=joao@gmail.com
ADMIN_EMAIL=joao@gmail.com
```

### Opção 2: SendGrid

#### Passo 1: Criar Chave de API
1. Acesse: https://app.sendgrid.com/settings/api_keys
2. Clique "Create API Key"
3. Nome: "Fluxa Recovery"
4. **Copie a chave gerada**

#### Passo 2: Atualizar .env
```bash
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=sua-api-key-aqui
EMAIL_FROM=seu-email@seudominio.com
ADMIN_EMAIL=admin@seudominio.com
```

### Opção 3: Outlook/Microsoft 365

```bash
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=seu-email@outlook.com
SMTP_PASS=sua-senha
EMAIL_FROM=seu-email@outlook.com
ADMIN_EMAIL=seu-email@outlook.com
```

## ✅ Testando a Configuração

1. **Reinicie o servidor:**
   ```bash
   npm start
   ```
   
   Você deve ver no console:
   ```
   SMTP conectado e pronto para enviar e-mails
   ```

2. **Teste o fluxo:**
   - Acesse http://localhost:3000/login.html
   - Clique "Esqueci minha senha"
   - Insira um e-mail válido
   - Faça login como admin
   - Clique "Resetar Senha"
   - **Verifique o e-mail do usuário** para receber a senha temporária

## 🔒 Segurança

- ✅ Senhas são **hasheadas com bcrypt** antes de salvar
- ✅ Variáveis SMTP **nunca são expostas** no frontend
- ✅ Apenas admins podem resetar senhas
- ✅ Use **app-specific passwords** ou **API keys** (nunca senhas reais)
- ✅ Configure `NODE_ENV=production` em produção

## ❌ Solução de Problemas

### "SMTP conectado e pronto para enviar e-mails" não aparece?
- Verifique que `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` estão preenchidos
- Confirme que as credenciais estão corretas
- Reinicie o servidor: `npm start`

### E-mail não é recebido?
- Verifique pasta de SPAM/Lixo eletrônico
- Confirme que `ADMIN_EMAIL` e `EMAIL_FROM` estão preenchidos
- Verifique console do servidor para erros

### Erro "Invalid login" ou "Authentication failed"?
- Confirme que está usando App Password (não senha normal)
- Para Gmail: https://myaccount.google.com/apppasswords
- Tente criar uma nova App Password

## 📝 Variáveis Obrigatórias vs Opcionais

| Variável | Obrigatória | Descrição |
|----------|-----------|-----------|
| `SMTP_HOST` | Sim* | Servidor SMTP |
| `SMTP_PORT` | Sim* | Porta SMTP (587 ou 465) |
| `SMTP_USER` | Sim* | E-mail de autenticação |
| `SMTP_PASS` | Sim* | Senha ou API key |
| `EMAIL_FROM` | Não | Padrão: `noreply@fluxa.com` |
| `ADMIN_EMAIL` | Não | Se vazio, notificação não é enviada |

*Se todas forem preenchidas, e-mails são enviados automaticamente.  
Se não preenchidas, sistema funciona normalmente (apenas sem e-mails automáticos).

## 🎯 Fluxo de E-mail

```
Usuário solicita reset
    ↓
(EMAIL_FROM configurado?) 
    → Sim: E-mail com senha temporária → usuário
    → Não: Admin copia e repassa manualmente
    ↓
(ADMIN_EMAIL configurado?)
    → Sim: Notificação → admin
    → Não: Admin vê no painel (sem e-mail)
```

## 📞 Suporte

Para mais informações sobre SMTP:
- Gmail: https://support.google.com/mail/answer/185833
- SendGrid: https://sendgrid.com/docs/for-developers/sending-email/authentication/
- Outlook: https://support.microsoft.com/en-us/office/pop-imap-and-smtp-settings-8e5f89b8-c164-4b8f-b26a-5f69c8200e38
