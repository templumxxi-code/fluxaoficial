const { Pool } = require('pg');
const mysql = require('mysql2/promise');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const DB_PATH = './fluxa.db';
const DATABASE_URL = process.env.DATABASE_URL || process.env.MYSQL_URL;

class Database {
    constructor() {
        if (DATABASE_URL && /^mysql/i.test(DATABASE_URL)) {
            this.type = 'mysql';
            this.initMySQL(DATABASE_URL);
        } else if (DATABASE_URL) {
            this.type = 'postgres';
            this.pool = new Pool({
                connectionString: DATABASE_URL,
                ssl: { rejectUnauthorized: false }
            });
            this.initPostgres();
        } else {
            this.type = 'sqlite';
            this.db = new sqlite3.Database(DB_PATH, (err) => {
                if (err) {
                    console.error('Erro ao conectar ao banco de dados SQLite:', err.message);
                } else {
                    console.log('Conectado ao banco de dados SQLite.');
                    this.initSQLite();
                }
            });
        }
    }

    async initPostgres() {
        try {
            await this.pool.query('SELECT 1');
            console.log('Conectado ao PostgreSQL.');

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    role TEXT DEFAULT 'user',
                    name TEXT,
                    phone TEXT,
                    cpf TEXT,
                    is_paid BOOLEAN DEFAULT FALSE,
                    plan_valid_until TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    is_active BOOLEAN DEFAULT TRUE,
                    is_lifetime BOOLEAN DEFAULT FALSE,
                    must_change_password BOOLEAN DEFAULT FALSE
                )
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS phone TEXT
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS cpf TEXT
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT FALSE
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS plan_valid_until TEXT
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE
            `);

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS financial_data (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id),
                    type TEXT NOT NULL,
                    category TEXT,
                    amount REAL NOT NULL,
                    rendimento REAL DEFAULT 0,
                    date TEXT NOT NULL,
                    description TEXT,
                    centro_id TEXT DEFAULT 'default',
                    recorrencia TEXT DEFAULT 'eventual',
                    natureza TEXT DEFAULT 'variavel',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS rendimento REAL DEFAULT 0
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS recorrencia TEXT DEFAULT 'eventual'
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS natureza TEXT DEFAULT 'variavel'
            `);

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS financial_centers (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id),
                    name TEXT NOT NULL,
                    type TEXT DEFAULT 'conta',
                    balance REAL DEFAULT 0,
                    description TEXT DEFAULT '',
                    orcamento REAL DEFAULT 0,
                    alerta_percentual REAL DEFAULT 90,
                    meta REAL DEFAULT 0,
                    banco TEXT DEFAULT '',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await this.pool.query(`
                ALTER TABLE financial_centers
                ADD COLUMN IF NOT EXISTS banco TEXT DEFAULT ''
            `);

            await this.createAdminUser();
        } catch (err) {
            console.error('Erro ao inicializar PostgreSQL:', err);
        }
    }

    async initMySQL(databaseUrl) {
        try {
            const dbUrl = new URL(databaseUrl);
            const config = {
                host: dbUrl.hostname,
                port: dbUrl.port ? Number(dbUrl.port) : 3306,
                user: decodeURIComponent(dbUrl.username),
                password: decodeURIComponent(dbUrl.password),
                database: dbUrl.pathname ? dbUrl.pathname.replace(/^\//, '') : '',
                waitForConnections: true,
                connectionLimit: 10,
                queueLimit: 0
            };

            if (dbUrl.protocol === 'mysqls:' || dbUrl.searchParams.get('ssl') === 'true') {
                config.ssl = { rejectUnauthorized: false };
            }

            this.pool = mysql.createPool(config);
            this.db = {
                get: (sql, params, callback) => {
                    this.pool.query(sql, params)
                        .then(([rows]) => callback(null, rows[0] || null))
                        .catch(callback);
                },
                all: (sql, params, callback) => {
                    this.pool.query(sql, params)
                        .then(([rows]) => callback(null, rows))
                        .catch(callback);
                },
                run: (sql, params, callback) => {
                    this.pool.query(sql, params)
                        .then(([result]) => callback(null, result.insertId || result.affectedRows))
                        .catch(callback);
                }
            };

            await this.pool.query('SELECT 1');
            console.log('Conectado ao MySQL.');

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS users (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    role VARCHAR(50) DEFAULT 'user',
                    name VARCHAR(255),
                    phone VARCHAR(100),
                    cpf VARCHAR(30),
                    is_paid BOOLEAN DEFAULT FALSE,
                    plan_valid_until TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    is_active BOOLEAN DEFAULT TRUE,
                    is_lifetime BOOLEAN DEFAULT FALSE,
                    must_change_password BOOLEAN DEFAULT FALSE
                )
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS phone VARCHAR(100)
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS cpf VARCHAR(30)
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS is_paid BOOLEAN DEFAULT FALSE
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS plan_valid_until TEXT
            `);

            await this.pool.query(`
                ALTER TABLE users
                ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE
            `);

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS financial_data (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    user_id INT NOT NULL,
                    type TEXT NOT NULL,
                    category TEXT,
                    amount DOUBLE NOT NULL,
                    rendimento DOUBLE DEFAULT 0,
                    date TEXT NOT NULL,
                    description TEXT,
                    centro_id TEXT DEFAULT 'default',
                    recorrencia TEXT DEFAULT 'eventual',
                    natureza TEXT DEFAULT 'variavel',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS rendimento DOUBLE DEFAULT 0
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS recorrencia TEXT DEFAULT 'eventual'
            `);

            await this.pool.query(`
                ALTER TABLE financial_data
                ADD COLUMN IF NOT EXISTS natureza TEXT DEFAULT 'variavel'
            `);

            await this.pool.query(`
                CREATE TABLE IF NOT EXISTS financial_centers (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    user_id INT NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    type VARCHAR(50) DEFAULT 'conta',
                    balance DOUBLE DEFAULT 0,
                    description TEXT DEFAULT '',
                    orcamento DOUBLE DEFAULT 0,
                    alerta_percentual DOUBLE DEFAULT 90,
                    meta DOUBLE DEFAULT 0,
                    banco VARCHAR(255) DEFAULT '',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            `);

            await this.pool.query(`
                ALTER TABLE financial_centers
                ADD COLUMN IF NOT EXISTS banco VARCHAR(255) DEFAULT ''
            `);

            await this.createAdminUser();
        } catch (err) {
            console.error('Erro ao inicializar MySQL:', err);
        }
    }
    initSQLite() {
        const self = this;

        this.db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role TEXT DEFAULT 'user',
                name TEXT,
                phone TEXT,
                cpf TEXT,
                is_paid BOOLEAN DEFAULT 0,
                plan_valid_until TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                is_active BOOLEAN DEFAULT 1,
                is_lifetime BOOLEAN DEFAULT 0,
                must_change_password BOOLEAN DEFAULT 0
            )
        `, (err) => {
            if (err) {
                console.error('Erro ao criar tabela users:', err);
            } else {
                console.log('Tabela users criada/verificada');
                this.db.all('PRAGMA table_info(users)', (pragmaErr, columns) => {
                    if (pragmaErr) {
                        console.error('Erro ao verificar colunas de users:', pragmaErr);
                        setTimeout(() => self.createAdminUser(), 100);
                        return;
                    }

                    const columnNames = Array.isArray(columns) ? columns.map(col => col.name) : [];

                    if (!columnNames.includes('phone')) {
                        this.db.run('ALTER TABLE users ADD COLUMN phone TEXT', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna phone em users:', alterErr);
                            } else {
                                console.log('Coluna phone adicionada em users');
                            }
                        });
                    }

                    if (!columnNames.includes('cpf')) {
                        this.db.run('ALTER TABLE users ADD COLUMN cpf TEXT', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna cpf em users:', alterErr);
                            } else {
                                console.log('Coluna cpf adicionada em users');
                            }
                        });
                    }

                    if (!columnNames.includes('is_paid')) {
                        this.db.run('ALTER TABLE users ADD COLUMN is_paid BOOLEAN DEFAULT 0', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna is_paid em users:', alterErr);
                            } else {
                                console.log('Coluna is_paid adicionada em users');
                            }
                        });
                    }

                    if (!columnNames.includes('plan_valid_until')) {
                        this.db.run('ALTER TABLE users ADD COLUMN plan_valid_until TEXT', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna plan_valid_until em users:', alterErr);
                            } else {
                                console.log('Coluna plan_valid_until adicionada em users');
                            }
                        });
                    }

                    if (!columnNames.includes('must_change_password')) {
                        this.db.run('ALTER TABLE users ADD COLUMN must_change_password BOOLEAN DEFAULT 0', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna must_change_password em users:', alterErr);
                            } else {
                                console.log('Coluna must_change_password adicionada em users');
                            }
                        });
                    }

                    setTimeout(() => self.createAdminUser(), 100);
                });
            }
        });

        this.db.run(`
            CREATE TABLE IF NOT EXISTS financial_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                type TEXT NOT NULL,
                category TEXT,
                amount REAL NOT NULL,
                rendimento REAL DEFAULT 0,
                date TEXT NOT NULL,
                description TEXT,
                centro_id TEXT DEFAULT 'default',
                recorrencia TEXT DEFAULT 'eventual',
                natureza TEXT DEFAULT 'variavel',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `, (err) => {
            if (err) {
                console.error('Erro ao criar tabela financial_data:', err);
            } else {
                this.db.all('PRAGMA table_info(financial_data)', (pragmaErr, columns) => {
                    if (pragmaErr) {
                        console.error('Erro ao verificar colunas de financial_data:', pragmaErr);
                        return;
                    }

                    const hasRendimento = Array.isArray(columns) && columns.some(col => col.name === 'rendimento');
                    const hasRecorrencia = Array.isArray(columns) && columns.some(col => col.name === 'recorrencia');
                    const hasNatureza = Array.isArray(columns) && columns.some(col => col.name === 'natureza');

                    if (!hasRendimento) {
                        this.db.run('ALTER TABLE financial_data ADD COLUMN rendimento REAL DEFAULT 0', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna rendimento em financial_data:', alterErr);
                            } else {
                                console.log('Coluna rendimento adicionada em financial_data');
                            }
                        });
                    }

                    if (!hasRecorrencia) {
                        this.db.run('ALTER TABLE financial_data ADD COLUMN recorrencia TEXT DEFAULT \'eventual\'', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna recorrencia em financial_data:', alterErr);
                            } else {
                                console.log('Coluna recorrencia adicionada em financial_data');
                            }
                        });
                    }

                    if (!hasNatureza) {
                        this.db.run('ALTER TABLE financial_data ADD COLUMN natureza TEXT DEFAULT \'variavel\'', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna natureza em financial_data:', alterErr);
                            } else {
                                console.log('Coluna natureza adicionada em financial_data');
                            }
                        });
                    }
                });
            }
        });

        this.db.run(`
            CREATE TABLE IF NOT EXISTS financial_centers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                type TEXT DEFAULT 'conta',
                balance REAL DEFAULT 0,
                description TEXT DEFAULT '',
                orcamento REAL DEFAULT 0,
                alerta_percentual REAL DEFAULT 90,
                meta REAL DEFAULT 0,
                banco TEXT DEFAULT '',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `, (err) => {
            if (err) {
                console.error('Erro ao criar tabela financial_centers:', err);
            } else {
                this.db.all('PRAGMA table_info(financial_centers)', (pragmaErr, columns) => {
                    if (pragmaErr) {
                        console.error('Erro ao verificar colunas de financial_centers:', pragmaErr);
                        return;
                    }

                    const hasBanco = Array.isArray(columns) && columns.some(col => col.name === 'banco');
                    if (!hasBanco) {
                        this.db.run('ALTER TABLE financial_centers ADD COLUMN banco TEXT DEFAULT ""', (alterErr) => {
                            if (alterErr) {
                                console.error('Erro ao adicionar coluna banco em financial_centers:', alterErr);
                            } else {
                                console.log('Coluna banco adicionada em financial_centers');
                            }
                        });
                    }
                });
            }
        });
    }

    async createAdminUser() {
        const adminEmail = 'admin@fluxa.com';
        const adminPassword = 'AdminFluxa123';
        const hashedPassword = bcrypt.hashSync(adminPassword, 10);

        if (this.type === 'postgres') {
            try {
                const existing = await this.pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
                if (existing.rowCount === 0) {
                    const res = await this.pool.query(`
                        INSERT INTO users (email, password, role, name, is_active, is_lifetime)
                        VALUES ($1, $2, 'admin', 'Administrador Fluxa', TRUE, TRUE)
                        RETURNING id
                    `, [adminEmail, hashedPassword]);
                    console.log('Usuário admin criado com ID:', res.rows[0].id);
                }
            } catch (err) {
                console.error('Erro ao criar admin no PostgreSQL:', err);
            }
        } else {
            this.db.get('SELECT id FROM users WHERE email = ?', [adminEmail], (err, row) => {
                if (err) {
                    console.error('Erro ao verificar admin:', err);
                    return;
                }
                if (!row) {
                    this.db.run(`
                        INSERT INTO users (email, password, role, name, is_active, is_lifetime)
                        VALUES (?, ?, 'admin', 'Administrador Fluxa', 1, 1)
                    `, [adminEmail, hashedPassword], function(err) {
                        if (err) {
                            console.error('Erro ao criar admin:', err);
                        } else {
                            console.log('Usuário admin criado com ID:', this.lastID);
                        }
                    });
                }
            });
        }
    }

    createUser(userData, callback) {
        const { email, password, name, role = 'user', phone, cpf, is_paid = false, plan_valid_until = null } = userData;
        const hashedPassword = bcrypt.hashSync(password, 10);

        if (this.type === 'postgres') {
            this.pool.query(`
                INSERT INTO users (email, password, role, name, phone, cpf, is_paid, plan_valid_until)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING id
            `, [email, hashedPassword, role, name, phone, cpf, is_paid, plan_valid_until])
                .then((res) => callback(null, res.rows[0].id))
                .catch((err) => callback(err, null));
        } else {
            this.db.run(`
                INSERT INTO users (email, password, role, name, phone, cpf, is_paid, plan_valid_until)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [email, hashedPassword, role, name, phone, cpf, is_paid ? 1 : 0, plan_valid_until], function(err) {
                callback(err, this ? this.lastID : null);
            });
        }
    }

    getUserByEmail(email, callback) {
        if (this.type === 'postgres') {
            this.pool.query('SELECT * FROM users WHERE email = $1 AND is_active = TRUE', [email])
                .then((res) => callback(null, res.rows[0]))
                .catch(callback);
        } else {
            this.db.get('SELECT * FROM users WHERE email = ? AND is_active = 1', [email], callback);
        }
    }

    getUserById(id, callback) {
        if (this.type === 'postgres') {
            this.pool.query(
                'SELECT id, email, role, name, phone, cpf, is_paid, plan_valid_until, created_at, is_active, is_lifetime, must_change_password FROM users WHERE id = $1',
                [id]
            )
                .then((res) => callback(null, res.rows[0]))
                .catch(callback);
        } else {
            this.db.get('SELECT id, email, role, name, phone, cpf, is_paid, plan_valid_until, created_at, is_active, is_lifetime, must_change_password FROM users WHERE id = ?', [id], callback);
        }
    }

    getAllUsers(callback) {
        if (this.type === 'postgres') {
            this.pool.query('SELECT id, email, role, name, phone, cpf, is_paid, plan_valid_until, created_at, is_active, is_lifetime, must_change_password FROM users ORDER BY created_at DESC')
                .then((res) => callback(null, res.rows))
                .catch(callback);
        } else {
            this.db.all('SELECT id, email, role, name, phone, cpf, is_paid, plan_valid_until, created_at, is_active, is_lifetime, must_change_password FROM users ORDER BY created_at DESC', callback);
        }
    }

    updateUser(id, userData, callback) {
        const fields = [];
        const values = [];
        const allowedFields = ['name', 'role', 'phone', 'cpf', 'is_active', 'is_paid', 'plan_valid_until', 'password', 'must_change_password'];

        allowedFields.forEach((key) => {
            if (userData[key] !== undefined) {
                fields.push(`${key} = ?`);
                if (key === 'password') {
                    // Hash password before saving
                    const hashed = bcrypt.hashSync(userData.password, 10);
                    values.push(hashed);
                } else {
                    values.push(userData[key]);
                }
            }
        });

        if (fields.length === 0) {
            return callback(null);
        }

        values.push(id);

        const query = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;

        if (this.type === 'postgres') {
            const postgresFields = fields.map((_, index) => `$${index + 1}`);
            const postgresQuery = `UPDATE users SET ${postgresFields.join(', ')} WHERE id = $${fields.length + 1}`;
            this.pool.query(postgresQuery, values)
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run(query, values, callback);
        }
    }

    deleteUser(id, callback) {
        if (this.type === 'postgres') {
            this.pool.query('DELETE FROM users WHERE id = $1', [id])
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run('DELETE FROM users WHERE id = ?', [id], callback);
        }
    }

    validatePassword(plainPassword, hashedPassword) {
        return bcrypt.compareSync(plainPassword, hashedPassword);
    }

    createFinancialData(userId, data, callback) {
        const { type, category, amount, rendimento = 0, date, description, centro_id = 'default', recorrencia = 'eventual', natureza = 'variavel' } = data;

        if (this.type === 'postgres') {
            this.pool.query(`
                INSERT INTO financial_data (user_id, type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING id
            `, [userId, type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza])
                .then((res) => callback(null, res.rows[0].id))
                .catch((err) => callback(err, null));
        } else {
            this.db.run(`
                INSERT INTO financial_data (user_id, type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [userId, type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza], function(err) {
                callback(err, this ? this.lastID : null);
            });
        }
    }

    getFinancialData(userId, filters = {}, callback) {
        let query;
        let params = [userId];

        if (this.type === 'postgres') {
            query = 'SELECT * FROM financial_data WHERE user_id = $1';
            if (filters.type) {
                query += ' AND type = $' + (params.length + 1);
                params.push(filters.type);
            }
            if (filters.centro_id && filters.centro_id !== 'all') {
                query += ' AND centro_id = $' + (params.length + 1);
                params.push(filters.centro_id);
            }
            if (filters.dateFrom) {
                query += ' AND date >= $' + (params.length + 1);
                params.push(filters.dateFrom);
            }
            if (filters.dateTo) {
                query += ' AND date <= $' + (params.length + 1);
                params.push(filters.dateTo);
            }
            query += ' ORDER BY date DESC, created_at DESC';

            this.pool.query(query, params)
                .then((res) => callback(null, res.rows))
                .catch(callback);
        } else {
            query = 'SELECT * FROM financial_data WHERE user_id = ?';
            if (filters.type) {
                query += ' AND type = ?';
                params.push(filters.type);
            }
            if (filters.centro_id && filters.centro_id !== 'all') {
                query += ' AND centro_id = ?';
                params.push(filters.centro_id);
            }
            if (filters.dateFrom) {
                query += ' AND date >= ?';
                params.push(filters.dateFrom);
            }
            if (filters.dateTo) {
                query += ' AND date <= ?';
                params.push(filters.dateTo);
            }
            query += ' ORDER BY date DESC, created_at DESC';
            this.db.all(query, params, callback);
        }
    }

    updateFinancialData(id, userId, data, callback) {
        const { type, category, amount, rendimento = 0, date, description, centro_id, recorrencia = 'eventual', natureza = 'variavel' } = data;
        if (this.type === 'postgres') {
            this.pool.query(`
                UPDATE financial_data SET type = $1, category = $2, amount = $3, rendimento = $4, date = $5, description = $6, centro_id = $7, recorrencia = $8, natureza = $9
                WHERE id = $10 AND user_id = $11
            `, [type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza, id, userId])
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run(`
                UPDATE financial_data SET type = ?, category = ?, amount = ?, rendimento = ?, date = ?, description = ?, centro_id = ?, recorrencia = ?, natureza = ?
                WHERE id = ? AND user_id = ?
            `, [type, category, amount, rendimento, date, description, centro_id, recorrencia, natureza, id, userId], callback);
        }
    }

    deleteFinancialData(id, userId, callback) {
        if (this.type === 'postgres') {
            this.pool.query('DELETE FROM financial_data WHERE id = $1 AND user_id = $2', [id, userId])
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run('DELETE FROM financial_data WHERE id = ? AND user_id = ?', [id, userId], callback);
        }
    }

    createFinancialCenter(userId, data, callback) {
        const {
            name,
            type = 'conta',
            balance = 0,
            description = '',
            orcamento = 0,
            alertaPercentual = 90,
            meta = 0,
            banco = ''
        } = data;
        if (this.type === 'postgres') {
            this.pool.query(`
                INSERT INTO financial_centers (user_id, name, type, balance, description, orcamento, alerta_percentual, meta, banco)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING id
            `, [userId, name, type, balance, description, orcamento, alertaPercentual, meta, banco])
                .then((res) => callback(null, res.rows[0].id))
                .catch((err) => callback(err, null));
        } else {
            this.db.run(`
                INSERT INTO financial_centers (user_id, name, type, balance, description, orcamento, alerta_percentual, meta, banco)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [userId, name, type, balance, description, orcamento, alertaPercentual, meta, banco], function(err) {
                callback(err, this ? this.lastID : null);
            });
        }
    }

    getFinancialCenters(userId, callback) {
        if (this.type === 'postgres') {
            this.pool.query('SELECT * FROM financial_centers WHERE user_id = $1 ORDER BY name', [userId])
                .then((res) => callback(null, res.rows))
                .catch(callback);
        } else {
            this.db.all('SELECT * FROM financial_centers WHERE user_id = ? ORDER BY name', [userId], callback);
        }
    }

    updateFinancialCenter(id, userId, data, callback) {
        const {
            name,
            type,
            balance,
            description = '',
            orcamento = 0,
            alertaPercentual = 90,
            meta = 0,
            banco = ''
        } = data;
        if (this.type === 'postgres') {
            this.pool.query(`
                UPDATE financial_centers SET name = $1, type = $2, balance = $3, description = $4, orcamento = $5, alerta_percentual = $6, meta = $7, banco = $8
                WHERE id = $9 AND user_id = $10
            `, [name, type, balance, description, orcamento, alertaPercentual, meta, banco, id, userId])
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run(`
                UPDATE financial_centers SET name = ?, type = ?, balance = ?, description = ?, orcamento = ?, alerta_percentual = ?, meta = ?, banco = ?
                WHERE id = ? AND user_id = ?
            `, [name, type, balance, description, orcamento, alertaPercentual, meta, banco, id, userId], callback);
        }
    }

    deleteFinancialCenter(id, userId, callback) {
        if (this.type === 'postgres') {
            this.pool.query('DELETE FROM financial_centers WHERE id = $1 AND user_id = $2', [id, userId])
                .then(() => callback(null))
                .catch(callback);
        } else {
            this.db.run('DELETE FROM financial_centers WHERE id = ? AND user_id = ?', [id, userId], callback);
        }
    }

    close() {
        if (this.type === 'postgres') {
            this.pool.end().catch((err) => console.error('Erro ao fechar conexão PostgreSQL:', err));
        } else {
            this.db.close((err) => {
                if (err) {
                    console.error('Erro ao fechar banco de dados:', err);
                } else {
                    console.log('Banco de dados fechado.');
                }
            });
        }
    }
}

module.exports = new Database();