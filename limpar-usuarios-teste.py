#!/usr/bin/env python3
"""
Script para limpar todos os usuários de teste do banco de dados
Mantém apenas o usuário administrador
"""

import sqlite3
import os

DB_FILE = 'fluxa.db'

if not os.path.exists(DB_FILE):
    print(f"❌ Arquivo {DB_FILE} não encontrado!")
    exit(1)

conn = sqlite3.connect(DB_FILE)
cur = conn.cursor()

try:
    # Ver quantos usuários existem agora
    cur.execute('SELECT COUNT(*), COUNT(CASE WHEN role = "admin" THEN 1 END) FROM users')
    total, admins = cur.fetchone()
    print(f"📊 Usuários no banco: {total}")
    print(f"👤 Administradores: {admins}")
    
    # Listar todos os usuários
    cur.execute('SELECT id, email, name, role FROM users ORDER BY role DESC')
    usuarios = cur.fetchall()
    print("\n📋 Usuários existentes:")
    for uid, email, name, role in usuarios:
        print(f"   ID: {uid} | Email: {email} | Nome: {name} | Role: {role}")
    
    # Confirmar exclusão
    confirmacao = input("\n⚠️  Tem certeza que quer deletar TODOS os usuários (menos admin)? (s/n): ").strip().lower()
    if confirmacao != 's':
        print("❌ Operação cancelada")
        exit(1)
    
    # Deletar todos os usuários que não são admin
    cur.execute('DELETE FROM users WHERE role != "admin"')
    deletados = cur.rowcount
    
    conn.commit()
    
    if deletados > 0:
        print(f"\n✅ {deletados} usuário(s) de teste deletado(s) com sucesso!")
    else:
        print("\n✅ Nenhum usuário de teste para deletar")
    
    # Ver o resultado final
    cur.execute('SELECT id, email, name, role FROM users')
    usuarios_restantes = cur.fetchall()
    print("\n👥 Usuários restantes no banco:")
    for uid, email, name, role in usuarios_restantes:
        print(f"   ID: {uid} | Email: {email} | Nome: {name} | Role: {role}")
    
except Exception as e:
    print(f"❌ Erro: {e}")
    conn.rollback()
finally:
    conn.close()
