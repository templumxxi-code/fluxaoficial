# 🚀 DEPLOYMENT FLUXA - GUIA COMPLETO

## ✅ STATUS ATUAL
- ✅ Código no GitHub: `furrieltubarao-arch/fluxa-sistema-financeiro`
- ✅ Sistema funcionando localmente
- ❌ Projeto ainda não criado na Railway

## 📋 PASSO 1: CRIAR CONTA NA RAILWAY

1. Acesse: **https://railway.app**
2. Clique em **"Sign Up"** (se não tiver conta)
3. **Login com GitHub** (mais fácil - autoriza automaticamente)

## 📋 PASSO 2: CRIAR NOVO PROJETO

1. Clique em **"New Project"**
2. Selecione **"Deploy from GitHub"**
3. **Autorize Railway** a acessar seu GitHub
4. **Procure por:** `templumxxi-code/fluxaoficial` ou pelo repositório que você estiver usando
5. **Selecione o repositório**
6. Clique em **"Deploy"**

## 📋 PASSO 3: AGUARDAR DETECÇÃO AUTOMÁTICA

Railway vai detectar automaticamente:
- ✅ Node.js (pelo package.json)
- ✅ Porta configurada via `process.env.PORT`
- ✅ Comando start: `npm start`

## 📋 PASSO 4: CONFIGURAR VARIÁVEIS DE AMBIENTE

1. Vá na aba **"Variables"** do seu projeto
2. Clique em **"Add Variable"**
3. Adicione estas variáveis obrigatórias:

```
JWT_SECRET=fluxa-secret-key-2024-production-change-this-123456789
NODE_ENV=production
```

4. Se o Railway não criar automaticamente, adicione também:

```
DATABASE_URL=postgresql://user:password@host:port/database
```

> Se você usar o plugin de PostgreSQL da Railway, ele geralmente gera `DATABASE_URL` automaticamente.

5. Se quiser enviar e-mails pelo sistema, configure:

```
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=noreply@fluxa.com
ADMIN_EMAIL=seu-email-de-admin@dominio.com
```

## 📋 PASSO 5: DEPLOY AUTOMÁTICO

Após configurar as variáveis, Railway fará **deploy automático**.

## 📋 PASSO 6: VERIFICAR URL

1. Vá na aba **"Settings"**
2. Procure por **"Domain"** ou **"URL"**
3. Copie a URL gerada (exemplo: `https://fluxa-sistema-financeiro.up.railway.app`)

## 📋 PASSO 7: TESTAR SISTEMA

1. Acesse: `SUA_URL/login`
2. **Credenciais:**
   - Email: `admin@fluxa.com`
   - Senha: `AdminFluxa123`

## ⚠️ DICAS IMPORTANTES

- **Mude o JWT_SECRET** para algo único e seguro
- **Mude a senha padrão** do admin depois
- Railway oferece **512MB RAM grátis** (suficiente)
- **Deploy automático** quando você fizer push no GitHub

## 🆘 SE DER ERRO

Verifique:
1. ✅ Repositório está **público** no GitHub
2. ✅ Todas as **variáveis de ambiente** estão corretas
3. ✅ Railway conseguiu **conectar ao GitHub**

## 🎉 PRONTO!

Seu sistema Fluxa estará **online 24/7**! 🌍

---

**Vá para Railway agora e siga estes passos!** 🚀