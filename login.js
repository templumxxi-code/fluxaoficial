function login(email, password) {
    return fetch('/api/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Credenciais inválidas');
        }
        return response.json();
    })
    .then(data => {
        // Salvar token e dados do usuário
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
            token: data.token,
            user: data.user,
            isAuthenticated: true
        }));
        return data;
    });
}

function redirectToDashboard() {
    // Verificar se precisa mudar a senha
    const authData = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}');
    if (authData.user && authData.user.must_change_password) {
        window.location.href = '/change-password.html';
    } else {
        window.location.href = '/';
    }
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showError(message) {
    const errorElement = document.getElementById('loginError');
    if (!errorElement) return;
    errorElement.textContent = message;
    errorElement.classList.toggle('visible', !!message);
}

document.addEventListener('DOMContentLoaded', () => {
    if (isAuthenticated()) {
        redirectToDashboard();
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');

    loginForm.addEventListener('submit', (event) => {
        event.preventDefault();
        showError('');

        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();

        if (!validateEmail(email)) {
            showError('Por favor, informe um e-mail válido.');
            emailInput.focus();
            return;
        }

        if (password.length < 8) {
            showError('A senha deve ter no mínimo 8 caracteres.');
            passwordInput.focus();
            return;
        }

        login(email, password).then(() => {
            redirectToDashboard();
        }).catch(error => {
            console.error('Erro no login:', error);
            showError('E-mail ou senha incorretos.');
        });
    });

    document.getElementById('forgotPasswordLink').addEventListener('click', (event) => {
        event.preventDefault();
        document.getElementById('resetPasswordModal').classList.add('active');
    });

    document.getElementById('closeResetModal').addEventListener('click', () => {
        document.getElementById('resetPasswordModal').classList.remove('active');
    });

    document.getElementById('resetPasswordModal').addEventListener('click', (event) => {
        if (event.target.id === 'resetPasswordModal') {
            document.getElementById('resetPasswordModal').classList.remove('active');
        }
    });

    document.getElementById('resetPasswordForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const email = document.getElementById('resetEmail').value.trim();
        const messageElement = document.getElementById('resetMessage');

        if (!email) {
            messageElement.textContent = 'Por favor, informe seu e-mail.';
            messageElement.style.color = '#e74c3c';
            return;
        }

        fetch('/api/password-reset-request', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success || data.message) {
                messageElement.textContent = 'Solicitação recebida! O administrador resetará sua senha em breve.';
                messageElement.style.color = '#27ae60';
                document.getElementById('resetPasswordForm').reset();
                setTimeout(() => {
                    document.getElementById('resetPasswordModal').classList.remove('active');
                    messageElement.textContent = '';
                }, 2000);
            } else {
                messageElement.textContent = data.error || 'Erro ao solicitar reset de senha.';
                messageElement.style.color = '#e74c3c';
            }
        })
        .catch(error => {
            console.error('Erro:', error);
            messageElement.textContent = 'Erro ao conectar com o servidor.';
            messageElement.style.color = '#e74c3c';
        });
    });

    document.getElementById('createAccountLink').addEventListener('click', (event) => {
        event.preventDefault();
        showError('O cadastro de novos acessos é realizado apenas pelo Administrador central.');
    });
});
