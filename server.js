const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const db = require('./database');
const nodemailer = require('nodemailer');

// Carregar variáveis de ambiente
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'fluxa-secret-key-default-change-me';

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('.')); // Servir arquivos estáticos

// Servir favicon
app.get('/favicon.ico', (req, res) => {
    res.sendFile(__dirname + '/LOGO.png.png');
});

// Middleware de autenticação
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Token não fornecido' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido' });
        }
        req.user = user;
        next();
    });
}

// Middleware para verificar se é admin
function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Acesso negado. Apenas administradores.' });
    }
    next();
}

// Rota de login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    console.log('Tentativa de login:', email);

    db.getUserByEmail(email, (err, user) => {
        if (err) {
            console.error('Erro ao buscar usuário:', err);
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }

        if (!user) {
            console.log('Usuário não encontrado:', email);
            return res.status(401).json({ error: 'Credenciais inválidas' });
        }

        console.log('Usuário encontrado:', user.email, 'Role:', user.role);

        if (!db.validatePassword(password, user.password)) {
            console.log('Senha inválida para:', email);
            return res.status(401).json({ error: 'Credenciais inválidas' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                name: user.name,
                must_change_password: user.must_change_password || false
            }
        });
    });
});

// Rota para obter dados do usuário atual
app.get('/api/user', authenticateToken, (req, res) => {
    db.getUserById(req.user.id, (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }
        res.json(user);
    });
});

// Rotas de administração de usuários (apenas admin)
app.get('/api/users', authenticateToken, requireAdmin, (req, res) => {
    db.getAllUsers((err, users) => {
        if (err) {
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }
        res.json(users);
    });
});

app.post('/api/users', authenticateToken, requireAdmin, (req, res) => {
    const { email, password, name, role = 'user', phone, cpf, is_paid = false, plan_valid_until = null } = req.body;

    if (!email || !password || !name) {
        return res.status(400).json({ error: 'Email, senha e nome são obrigatórios' });
    }

    db.createUser({ email, password, name, role, phone, cpf, is_paid, plan_valid_until }, (err, userId) => {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed') || err.message.includes('duplicate key')) {
                return res.status(409).json({ error: 'Email já cadastrado' });
            }
            return res.status(500).json({ error: 'Erro ao criar usuário' });
        }

        res.status(201).json({ id: userId, message: 'Usuário criado com sucesso' });
    });
});

app.put('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const { name, role, is_active, phone, cpf, is_paid, plan_valid_until } = req.body;

    db.updateUser(id, { name, role, is_active, phone, cpf, is_paid, plan_valid_until }, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao atualizar usuário' });
        }
        res.json({ message: 'Usuário atualizado com sucesso' });
    });
});

app.delete('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;

    db.deleteUser(id, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao deletar usuário' });
        }
        res.json({ message: 'Usuário desativado com sucesso' });
    });
});

// Armazenar solicitações de reset de senha em memória
const passwordResetRequests = [];

// Configurar transporte de e-mail via Nodemailer (SMTP)
let mailTransporter = null;
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const EMAIL_FROM = process.env.EMAIL_FROM || 'no-reply@fluxa.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || null;

if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS) {
    mailTransporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: parseInt(SMTP_PORT, 10),
        secure: SMTP_PORT == 465, // true for 465, false for other ports
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });

    // Verificar transporte
    mailTransporter.verify().then(() => {
        console.log('SMTP conectado e pronto para enviar e-mails');
    }).catch(err => {
        console.error('Falha ao conectar SMTP:', err.message || err);
        mailTransporter = null;
    });
}

function sendEmail(to, subject, text, html) {
    if (!mailTransporter) {
        console.warn('Transportador de e-mail não configurado. E-mail não enviado:', subject);
        return Promise.resolve(false);
    }

    const mailOptions = {
        from: EMAIL_FROM,
        to,
        subject,
        text,
        html
    };

    return mailTransporter.sendMail(mailOptions)
        .then(info => {
            console.log('E-mail enviado para', to, 'messageId=', info.messageId || '(n/a)');
            return true;
        })
        .catch(err => {
            console.error('Erro ao enviar e-mail para', to, err.message || err);
            return false;
        });
}

// Rota para solicitar reset de senha (sem autenticação)
app.post('/api/password-reset-request', (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ error: 'Email é obrigatório' });
    }

    db.getUserByEmail(email, (err, user) => {
        if (err || !user) {
            // Não revelar se o email existe ou não por segurança
            return res.json({ success: true, message: 'Se o email existe, uma solicitação foi enviada' });
        }

        // Verificar se já existe solicitação pendente
        const existingRequest = passwordResetRequests.find(r => r.email === email && !r.processed);
        if (existingRequest) {
            return res.json({ success: true, message: 'Solicitação já registrada' });
        }

        // Adicionar solicitação
        passwordResetRequests.push({
            id: user.id,
            email: email,
            userName: user.name,
            requestedAt: new Date(),
            processed: false
        });

            console.log(`Solicitação de reset de senha para: ${email}`);

            // Notificar administrador por e-mail (se configurado)
            if (ADMIN_EMAIL && mailTransporter) {
                const subject = `Fluxa - Solicitação de reset de senha: ${email}`;
                const body = `O usuário ${user.name} (${email}) solicitou reset de senha em ${new Date().toLocaleString()}.
    Acesse o painel do administrador para resetar a senha.`;
                sendEmail(ADMIN_EMAIL, subject, body, null).then(() => {
                    console.log('Notificação de solicitação enviada ao administrador');
                });
            }

            res.json({ success: true, message: 'Solicitação recebida' });
    });
});

// Obter solicitações de reset pendentes (apenas admin)
app.get('/api/password-reset-requests', authenticateToken, requireAdmin, (req, res) => {
    const pendingRequests = passwordResetRequests
        .filter(r => !r.processed)
        .map(r => ({
            id: r.id,
            email: r.email,
            userName: r.userName,
            requestedAt: r.requestedAt
        }));

    res.json(pendingRequests);
});

// Resetar senha do usuário (apenas admin)
app.put('/api/reset-user-password/:id', authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    const tempPassword = generateStrongPassword(12);
    // Buscar usuário para obter e-mail
    db.getUserById(id, (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }

        db.updateUser(id, { password: tempPassword, must_change_password: true }, (err) => {
            if (err) {
                return res.status(500).json({ error: 'Erro ao resetar senha' });
            }

            // Marcar solicitação como processada
            const request = passwordResetRequests.find(r => r.id === parseInt(id) && !r.processed);
            if (request) {
                request.processed = true;
            }

            const instructions = 'Compartilhe esta senha temporária com o usuário de forma segura. O usuário deve alterá-la na primeira vez que fazer login.';

            // Enviar e-mail ao usuário com a senha temporária, se possível
            if (mailTransporter) {
                const subject = 'Fluxa - Senha temporária gerada';
                const text = `Olá ${user.name || ''},\n\nFoi gerada uma senha temporária para sua conta no Fluxa:\n\nSenha temporária: ${tempPassword}\n\n${instructions}\n\nAtenciosamente,\nEquipe Fluxa`;
                const html = `<p>Olá ${user.name || ''},</p><p>Foi gerada uma senha temporária para sua conta no Fluxa:</p><p><strong>${tempPassword}</strong></p><p>${instructions}</p><p>Atenciosamente,<br/>Equipe Fluxa</p>`;

                sendEmail(user.email, subject, text, html).then(sent => {
                    if (sent) {
                        return res.json({ success: true, message: 'Senha resetada e e-mail enviado ao usuário', tempPassword, instructions });
                    } else {
                        return res.json({ success: true, message: 'Senha resetada, porém falha ao enviar e-mail', tempPassword, instructions });
                    }
                });
            } else {
                // Sem transporte configurado, retornar senha na resposta para o admin copiar
                return res.json({ success: true, message: 'Senha resetada com sucesso', tempPassword, instructions });
            }
        });
    });
});

// Endpoint para usuário mudar sua própria senha (com autenticação)
app.post('/api/change-password', authenticateToken, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Senha atual e nova senha são obrigatórias' });
    }

    if (newPassword.length < 8) {
        return res.status(400).json({ error: 'A nova senha deve ter no mínimo 8 caracteres' });
    }

    // Buscar usuário
    db.getUserById(userId, (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }

        // Validar senha atual
        if (!db.validatePassword(currentPassword, user.password)) {
            return res.status(401).json({ error: 'Senha atual incorreta' });
        }

        // Atualizar para nova senha e marcar que não precisa mudar mais
        db.updateUser(userId, { password: newPassword, must_change_password: false }, (err) => {
            if (err) {
                return res.status(500).json({ error: 'Erro ao atualizar senha' });
            }
            res.json({ success: true, message: 'Senha alterada com sucesso!' });
        });
    });
});

// Função para gerar senha forte
function generateStrongPassword(length = 12) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}
app.get('/api/financial-data', authenticateToken, (req, res) => {
    const filters = {
        type: req.query.type,
        centro_id: req.query.centro_id,
        dateFrom: req.query.dateFrom,
        dateTo: req.query.dateTo
    };

    db.getFinancialData(req.user.id, filters, (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }
        res.json(data);
    });
});

app.post('/api/financial-data', authenticateToken, (req, res) => {
    const data = req.body;
    data.user_id = req.user.id;

    db.createFinancialData(req.user.id, data, (err, id) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao salvar dados' });
        }
        res.status(201).json({ id, message: 'Dados salvos com sucesso' });
    });
});

app.put('/api/financial-data/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const data = req.body;

    db.updateFinancialData(id, req.user.id, data, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao atualizar dados' });
        }
        res.json({ message: 'Dados atualizados com sucesso' });
    });
});

app.delete('/api/financial-data/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.deleteFinancialData(id, req.user.id, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao deletar dados' });
        }
        res.json({ message: 'Dados deletados com sucesso' });
    });
});

// Rotas de centros financeiros
app.get('/api/financial-centers', authenticateToken, (req, res) => {
    db.getFinancialCenters(req.user.id, (err, centers) => {
        if (err) {
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }
        res.json(centers);
    });
});

app.post('/api/financial-centers', authenticateToken, (req, res) => {
    const data = req.body;

    db.createFinancialCenter(req.user.id, data, (err, id) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao criar centro financeiro' });
        }
        res.status(201).json({ id, message: 'Centro financeiro criado com sucesso' });
    });
});

app.put('/api/financial-centers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const data = req.body;

    db.updateFinancialCenter(id, req.user.id, data, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao atualizar centro financeiro' });
        }
        res.json({ message: 'Centro financeiro atualizado com sucesso' });
    });
});

app.delete('/api/financial-centers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.deleteFinancialCenter(id, req.user.id, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao deletar centro financeiro' });
        }
        res.json({ message: 'Centro financeiro deletado com sucesso' });
    });
});

// Rota para servir o index.html
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

// Rota para servir o login.html
app.get('/login', (req, res) => {
    res.sendFile(__dirname + '/login.html');
});

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close();
    process.exit(0);
});