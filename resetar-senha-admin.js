const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();

const DB_FILE = 'fluxa.db';
const NOVA_SENHA = 'Admin123456';

const db = new sqlite3.Database(DB_FILE, (err) => {
    if (err) {
        console.error('❌ Erro ao conectar ao banco:', err);
        process.exit(1);
    }
    
    // Hash da nova senha
    const senhaHash = bcrypt.hashSync(NOVA_SENHA, 10);
    
    // Atualizar senha do admin
    db.run('UPDATE users SET password = ? WHERE role = "admin"', [senhaHash], function(err) {
        if (err) {
            console.error('❌ Erro ao atualizar senha:', err);
            db.close();
            process.exit(1);
        }
        
        console.log('✅ Senha do admin resetada com sucesso!\n');
        console.log('📝 Nova credencial:');
        console.log(`   Email: admin@fluxa.com`);
        console.log(`   Senha: ${NOVA_SENHA}`);
        
        db.close();
    });
});
