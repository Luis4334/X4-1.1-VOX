from app import db_exec
db_exec("UPDATE hart_channel_config SET instrument_type='CORTE_AGUA', description='Corte de Agua (WC)', enabled=1 WHERE channel_idx=5", fetch=False)
print("DB updated")
