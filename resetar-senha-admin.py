#!/usr/bin/env python3
"""
Script para resetar senha do admin
"""

import sqlite3
import bcrypt

DB_FILE = 'fluxa.db'
NOVA_SENHA = 'Admin123456'

conn = sqlite3.connect(DB_FILE)
cur = conn.cursor()

try:
    # Hash da nova senha
    senha_hash = bcrypt.hashpw(NOVA_SENHA.encode(), bcrypt.gensalt(10)).decode()
    
    # Atualizar senha do admin
    cur.execute('UPDATE users SET password = ? WHERE role = "admin"', [senha_hash])
    
    conn.commit()
    
    print("✅ Senha do admin resetada com sucesso!")
    print(f"\n📝 Nova credencial:")
    print(f"   Email: admin@fluxa.com")
    print(f"   Senha: {NOVA_SENHA}")
    
except Exception as e:
    print(f"❌ Erro: {e}")
    conn.rollback()
finally:
    conn.close()
