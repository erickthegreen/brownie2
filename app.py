from flask import Flask, render_template, jsonify, request, send_from_directory
import json, os, random
from datetime import datetime, timedelta

app = Flask(__name__, template_folder='templates', static_folder='static')
app.config['PROPAGATE_EXCEPTIONS'] = False
app.config['JSON_SORT_KEYS'] = False

BASE_DIR  = os.path.dirname(os.path.abspath(__file__))
DATA_DIR  = os.path.join(BASE_DIR, "data")
DATA_FILE = os.path.join(DATA_DIR, "dados.json")

@app.errorhandler(400)
def bad_request(e):  return jsonify({"ok": False, "erro": "requisição inválida"}), 400
@app.errorhandler(404)
def not_found(e):    return jsonify({"ok": False, "erro": "não encontrado"}), 404
@app.errorhandler(500)
def server_error(e): return jsonify({"ok": False, "erro": str(e)}), 500

def dados_iniciais():
    hoje = datetime.today()
    vendas = []
    for i in range(60):
        data = (hoje - timedelta(days=i)).strftime("%Y-%m-%d")
        for _ in range(random.randint(2, 10)):
            pid = random.choices([1,2,3,4,5,6,7,8], weights=[25,20,15,15,5,8,7,5])[0]
            vendas.append({"data": data, "produto_id": pid, "quantidade": random.randint(1, 4)})
    return {
        "produtos": [
            {"id":1,"nome":"Brownie Tradicional","preco":8.00,"custo":2.50,"categoria":"Clássico"},
            {"id":2,"nome":"Brownie Nutella","preco":12.00,"custo":4.00,"categoria":"Premium"},
            {"id":3,"nome":"Brownie Meio Amargo","preco":9.00,"custo":3.00,"categoria":"Clássico"},
            {"id":4,"nome":"Brownie Oreo","preco":11.00,"custo":3.80,"categoria":"Premium"},
            {"id":5,"nome":"Brownie Diet","preco":10.00,"custo":3.50,"categoria":"Especial"},
            {"id":6,"nome":"Brownie Red Velvet","preco":13.00,"custo":4.50,"categoria":"Premium"},
            {"id":7,"nome":"Caixa 6 un.","preco":45.00,"custo":14.00,"categoria":"Combo"},
            {"id":8,"nome":"Caixa 12 un.","preco":85.00,"custo":26.00,"categoria":"Combo"},
        ],
        "ingredientes": [
            {"id":1,"nome":"Farinha de trigo","unidade":"kg","quantidade":5,"preco_unit":4.49,"categoria":"Base"},
            {"id":2,"nome":"Chocolate em pó","unidade":"kg","quantidade":2,"preco_unit":38.50,"categoria":"Base"},
            {"id":3,"nome":"Açúcar","unidade":"kg","quantidade":4,"preco_unit":4.00,"categoria":"Base"},
            {"id":4,"nome":"Manteiga","unidade":"kg","quantidade":2,"preco_unit":22.00,"categoria":"Gordura"},
            {"id":5,"nome":"Ovos","unidade":"dúzia","quantidade":3,"preco_unit":12.00,"categoria":"Proteína"},
            {"id":6,"nome":"Nutella","unidade":"kg","quantidade":1,"preco_unit":55.00,"categoria":"Recheio"},
            {"id":7,"nome":"Oreo","unidade":"pacote","quantidade":4,"preco_unit":7.50,"categoria":"Recheio"},
            {"id":8,"nome":"Embalagens","unidade":"un","quantidade":100,"preco_unit":0.80,"categoria":"Embalagem"},
        ],
        "despesas": [
            {"id":1,"nome":"Aluguel","valor":1500.00,"categoria":"Fixa","vencimento":"05","mes":0,"pago":True},
            {"id":2,"nome":"Energia","valor":120.00,"categoria":"Fixa","vencimento":"10","mes":0,"pago":True},
            {"id":3,"nome":"Água","valor":60.00,"categoria":"Fixa","vencimento":"15","mes":0,"pago":False},
            {"id":4,"nome":"Gás","valor":115.00,"categoria":"Fixa","vencimento":"20","mes":0,"pago":False},
            {"id":5,"nome":"iFood taxa","valor":60.00,"categoria":"Plataforma","vencimento":"01","mes":0,"pago":True},
            {"id":6,"nome":"Marketing","valor":50.00,"categoria":"Marketing","vencimento":"","mes":0,"pago":False},
        ],
        "vendas": vendas,
        "vendas_dia": [],  # Vendas manuais do fim do dia
        "pix": [],         # Registro de PIX recebidos
        "eventos": [
            {"id":1,"data":hoje.strftime("%Y-%m-%d"),"titulo":"Entrega Mariana","desc":"10 caixas de 6 un.","cor":"#e8502a"},
            {"id":2,"data":(hoje+timedelta(days=3)).strftime("%Y-%m-%d"),"titulo":"Feira do Bairro","desc":"Stand na feira","cor":"#2e7d32"},
        ],
        "meta_mensal": 3000.00,
        "proximo_id": {"ingrediente":9,"despesa":7,"evento":3,"produto":9,"venda_dia":1,"pix":1},
    }

def carregar():
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(DATA_FILE):
        d = dados_iniciais()
        salvar(d)
        return d
    with open(DATA_FILE, encoding="utf-8") as f:
        d = json.load(f)
    # Garantir campos novos caso dados antigos não tenham
    if "vendas_dia" not in d: d["vendas_dia"] = []
    if "pix" not in d: d["pix"] = []
    if "proximo_id" not in d: d["proximo_id"] = {}
    if "venda_dia" not in d["proximo_id"]: d["proximo_id"]["venda_dia"] = 1
    if "pix" not in d["proximo_id"]: d["proximo_id"]["pix"] = 1
    if "produto" not in d["proximo_id"]: d["proximo_id"]["produto"] = 9
    return d

def salvar(d):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = DATA_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DATA_FILE)

# ── Analytics helpers ──────────────────────────────────────────────────────────
def kpis(d, mes, ano):
    pm = {p["id"]: p for p in d["produtos"]}
    vm = [v for v in d["vendas"]
          if datetime.strptime(v["data"],"%Y-%m-%d").month==mes
          and datetime.strptime(v["data"],"%Y-%m-%d").year==ano]
    receita  = sum(v["quantidade"]*pm[v["produto_id"]]["preco"]  for v in vm if v["produto_id"] in pm)
    custo_v  = sum(v["quantidade"]*pm[v["produto_id"]]["custo"]  for v in vm if v["produto_id"] in pm)
    desp     = sum(dep["valor"] for dep in d["despesas"])
    lucro    = receita - custo_v - desp
    itens    = sum(v["quantidade"] for v in vm)
    dias     = len(set(v["data"] for v in vm))

    # Vendas do dia atual
    hoje_str = datetime.today().strftime("%Y-%m-%d")
    vm_hoje  = [v for v in d["vendas"] if v["data"] == hoje_str]
    vd_hoje  = [v for v in d.get("vendas_dia",[]) if v.get("data") == hoje_str]
    rec_hoje = sum(v["quantidade"]*pm[v["produto_id"]]["preco"] for v in vm_hoje if v["produto_id"] in pm)
    rec_hoje += sum(v.get("valor_total",0) for v in vd_hoje)
    luc_hoje = sum(v["quantidade"]*(pm[v["produto_id"]]["preco"]-pm[v["produto_id"]]["custo"]) for v in vm_hoje if v["produto_id"] in pm)
    luc_hoje += sum(v.get("lucro",0) for v in vd_hoje)

    # PIX do dia
    pix_hoje = sum(p["valor"] for p in d.get("pix",[]) if p.get("data") == hoje_str)

    return {
        "receita":        round(receita,2),
        "custo_variavel": round(custo_v,2),
        "despesas_fixas": round(desp,2),
        "lucro":          round(lucro,2),
        "margem":         round(lucro/receita*100,1) if receita>0 else 0,
        "total_itens":    itens,
        "ticket_medio":   round(receita/dias,2) if dias>0 else 0,
        "meta_mensal":    d["meta_mensal"],
        "progresso_meta": round(receita/d["meta_mensal"]*100,1) if d["meta_mensal"]>0 else 0,
        "receita_hoje":   round(rec_hoje,2),
        "lucro_hoje":     round(luc_hoje,2),
        "pix_hoje":       round(pix_hoje,2),
    }

def ranking(d, mes, ano):
    pm = {p["id"]: p for p in d["produtos"]}
    vm = [v for v in d["vendas"]
          if datetime.strptime(v["data"],"%Y-%m-%d").month==mes
          and datetime.strptime(v["data"],"%Y-%m-%d").year==ano]
    r = {}
    for v in vm:
        pid = v["produto_id"]
        if pid not in pm: continue
        p = pm[pid]
        if pid not in r:
            r[pid] = {"nome":p["nome"],"quantidade":0,"receita":0.0,"lucro":0.0,"categoria":p["categoria"]}
        r[pid]["quantidade"] += v["quantidade"]
        r[pid]["receita"]    += v["quantidade"]*p["preco"]
        r[pid]["lucro"]      += v["quantidade"]*(p["preco"]-p["custo"])
    return sorted(r.values(), key=lambda x:x["quantidade"], reverse=True)

def vendas_dia_chart(d, mes, ano):
    pm = {p["id"]: p for p in d["produtos"]}
    vm = [v for v in d["vendas"]
          if datetime.strptime(v["data"],"%Y-%m-%d").month==mes
          and datetime.strptime(v["data"],"%Y-%m-%d").year==ano]
    r = {}
    for v in vm:
        dt = v["data"]; p = pm.get(v["produto_id"])
        if not p: continue
        r.setdefault(dt, {"receita":0,"lucro":0,"itens":0})
        r[dt]["receita"] += v["quantidade"]*p["preco"]
        r[dt]["lucro"]   += v["quantidade"]*(p["preco"]-p["custo"])
        r[dt]["itens"]   += v["quantidade"]
    return dict(sorted(r.items()))

def projecao(d):
    hoje = datetime.today()
    hist = []
    for delta in range(1, 4):
        m = hoje.month - delta; a = hoje.year
        if m <= 0: m += 12; a -= 1
        hist.append(kpis(d, m, a))
    avg_r = sum(k["receita"] for k in hist) / len(hist)
    avg_l = sum(k["lucro"]   for k in hist) / len(hist)
    proj = []
    for i in range(1, 4):
        m = hoje.month + i; a = hoje.year
        if m > 12: m -= 12; a += 1
        proj.append({
            "mes":          f"{m:02d}/{a}",
            "receita_proj": round(avg_r * (1.05**i), 2),
            "lucro_proj":   round(avg_l * (1.05**i), 2),
        })
    return proj

def historico_mensal(d):
    hoje = datetime.today()
    resultado = []
    for delta in range(5, -1, -1):
        m = hoje.month - delta; a = hoje.year
        if m <= 0: m += 12; a -= 1
        k = kpis(d, m, a)
        resultado.append({
            "label":          f"{m:02d}/{a}",
            "receita":        k["receita"],
            "lucro":          k["lucro"],
            "despesas":       k["despesas_fixas"],
            "custo_variavel": k["custo_variavel"],
        })
    return resultado

# ── Rotas principais ──────────────────────────────────────────────────────────
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/dashboard")
def api_dashboard():
    d    = carregar()
    hoje = datetime.today()
    mes  = int(request.args.get("mes", hoje.month))
    ano  = int(request.args.get("ano", hoje.year))
    deps_cats = {}
    for dep in d["despesas"]:
        deps_cats.setdefault(dep["categoria"], 0)
        deps_cats[dep["categoria"]] += dep["valor"]
    return jsonify({
        "kpis":           kpis(d, mes, ano),
        "ranking":        ranking(d, mes, ano),
        "vendas_por_dia": vendas_dia_chart(d, mes, ano),
        "despesas_cats":  deps_cats,
        "despesas":       d["despesas"],
        "ingredientes":   d["ingredientes"],
        "produtos":       d["produtos"],
        "eventos":        d["eventos"],
        "projecao":       projecao(d),
        "historico":      historico_mensal(d),
        "mes_atual":      mes,
        "ano_atual":      ano,
        "vendas_dia":     d.get("vendas_dia", []),
        "pix":            d.get("pix", []),
    })

# ── PRODUTOS ───────────────────────────────────────────────────────────────────
@app.route("/api/produtos", methods=["GET"])
def list_produtos():
    d = carregar()
    return jsonify({"ok": True, "produtos": d["produtos"]})

@app.route("/api/produtos", methods=["POST"])
def add_produto():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("nome") or b.get("preco") is None or b.get("custo") is None:
        return jsonify({"ok": False, "erro": "campos obrigatórios: nome, preco, custo"}), 400
    nid = d["proximo_id"].get("produto", 9)
    d["proximo_id"]["produto"] = nid + 1
    novo = {
        "id":        nid,
        "nome":      str(b["nome"]).strip(),
        "preco":     float(b["preco"]),
        "custo":     float(b["custo"]),
        "categoria": str(b.get("categoria", "Outros")),
    }
    d["produtos"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "produto": novo}), 201

@app.route("/api/produtos/<int:pid>", methods=["PUT"])
def upd_produto(pid):
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b:
        return jsonify({"ok": False, "erro": "body inválido"}), 400
    found = False
    for p in d["produtos"]:
        if p["id"] == pid:
            found = True
            if "nome"      in b: p["nome"]      = str(b["nome"]).strip()
            if "preco"     in b: p["preco"]      = float(b["preco"])
            if "custo"     in b: p["custo"]      = float(b["custo"])
            if "categoria" in b: p["categoria"]  = str(b["categoria"])
            break
    if not found:
        return jsonify({"ok": False, "erro": "produto não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

@app.route("/api/produtos/<int:pid>", methods=["DELETE"])
def del_produto(pid):
    d = carregar()
    antes = len(d["produtos"])
    d["produtos"] = [p for p in d["produtos"] if p["id"] != pid]
    if len(d["produtos"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── INGREDIENTES ───────────────────────────────────────────────────────────────
@app.route("/api/ingredientes", methods=["GET"])
def list_ingredientes():
    d = carregar()
    return jsonify({"ok": True, "ingredientes": d["ingredientes"]})

@app.route("/api/ingredientes", methods=["POST"])
def add_ingrediente():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("nome") or b.get("quantidade") is None or b.get("preco_unit") is None:
        return jsonify({"ok": False, "erro": "campos obrigatórios: nome, quantidade, preco_unit"}), 400
    nid = d["proximo_id"]["ingrediente"]
    d["proximo_id"]["ingrediente"] += 1
    novo = {
        "id":         nid,
        "nome":       str(b["nome"]).strip(),
        "unidade":    str(b.get("unidade", "un")),
        "quantidade": float(b["quantidade"]),
        "preco_unit": float(b["preco_unit"]),
        "categoria":  str(b.get("categoria", "Outros")),
    }
    d["ingredientes"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "ingrediente": novo}), 201

@app.route("/api/ingredientes/<int:iid>", methods=["PUT"])
def upd_ingrediente(iid):
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b:
        return jsonify({"ok": False, "erro": "body inválido"}), 400
    found = False
    for ig in d["ingredientes"]:
        if ig["id"] == iid:
            found = True
            if "nome"       in b: ig["nome"]       = str(b["nome"]).strip()
            if "unidade"    in b: ig["unidade"]     = str(b["unidade"])
            if "quantidade" in b: ig["quantidade"]  = float(b["quantidade"])
            if "preco_unit" in b: ig["preco_unit"]  = float(b["preco_unit"])
            if "categoria"  in b: ig["categoria"]   = str(b["categoria"])
            break
    if not found:
        return jsonify({"ok": False, "erro": "ingrediente não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

@app.route("/api/ingredientes/<int:iid>", methods=["DELETE"])
def del_ingrediente(iid):
    d = carregar()
    antes = len(d["ingredientes"])
    d["ingredientes"] = [ig for ig in d["ingredientes"] if ig["id"] != iid]
    if len(d["ingredientes"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── DESPESAS ───────────────────────────────────────────────────────────────────
@app.route("/api/despesas", methods=["GET"])
def list_despesas():
    d = carregar()
    return jsonify({"ok": True, "despesas": d["despesas"]})

@app.route("/api/despesas", methods=["POST"])
def add_despesa():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("nome") or b.get("valor") is None:
        return jsonify({"ok": False, "erro": "campos obrigatórios: nome, valor"}), 400
    nid = d["proximo_id"]["despesa"]
    d["proximo_id"]["despesa"] += 1
    novo = {
        "id":          nid,
        "nome":        str(b["nome"]).strip(),
        "valor":       float(b["valor"]),
        "categoria":   str(b.get("categoria", "Outros")),
        "vencimento":  str(b.get("vencimento", "")),
        "mes":         int(b.get("mes", 0)),
        "pago":        bool(b.get("pago", False)),
    }
    d["despesas"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "despesa": novo}), 201

@app.route("/api/despesas/<int:did>", methods=["PUT"])
def upd_despesa(did):
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b:
        return jsonify({"ok": False, "erro": "body inválido"}), 400
    found = False
    for dep in d["despesas"]:
        if dep["id"] == did:
            found = True
            if "nome"       in b: dep["nome"]       = str(b["nome"]).strip()
            if "valor"      in b: dep["valor"]       = float(b["valor"])
            if "categoria"  in b: dep["categoria"]   = str(b["categoria"])
            if "vencimento" in b: dep["vencimento"]  = str(b["vencimento"])
            if "pago"       in b: dep["pago"]        = bool(b["pago"])
            break
    if not found:
        return jsonify({"ok": False, "erro": "despesa não encontrada"}), 404
    salvar(d)
    return jsonify({"ok": True})

@app.route("/api/despesas/<int:did>", methods=["DELETE"])
def del_despesa(did):
    d = carregar()
    antes = len(d["despesas"])
    d["despesas"] = [dep for dep in d["despesas"] if dep["id"] != did]
    if len(d["despesas"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── EVENTOS ────────────────────────────────────────────────────────────────────
@app.route("/api/eventos", methods=["GET"])
def list_eventos():
    d = carregar()
    return jsonify({"ok": True, "eventos": d["eventos"]})

@app.route("/api/eventos", methods=["POST"])
def add_evento():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("data") or not b.get("titulo"):
        return jsonify({"ok": False, "erro": "campos obrigatórios: data, titulo"}), 400
    nid = d["proximo_id"]["evento"]
    d["proximo_id"]["evento"] += 1
    novo = {
        "id":     nid,
        "data":   str(b["data"]),
        "titulo": str(b["titulo"]).strip(),
        "desc":   str(b.get("desc", "")).strip(),
        "cor":    str(b.get("cor", "#e8502a")),
    }
    d["eventos"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "evento": novo}), 201

@app.route("/api/eventos/<int:eid>", methods=["DELETE"])
def del_evento(eid):
    d = carregar()
    antes = len(d["eventos"])
    d["eventos"] = [e for e in d["eventos"] if e["id"] != eid]
    if len(d["eventos"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── VENDAS (histórico automático) ──────────────────────────────────────────────
@app.route("/api/vendas", methods=["GET"])
def list_vendas():
    d = carregar()
    return jsonify({"ok": True, "vendas": d["vendas"][-100:]})

@app.route("/api/vendas", methods=["POST"])
def add_venda():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("produto_id") or not b.get("quantidade"):
        return jsonify({"ok": False, "erro": "campos obrigatórios: produto_id, quantidade"}), 400
    nova = {
        "data":        b.get("data", datetime.today().strftime("%Y-%m-%d")),
        "produto_id":  int(b["produto_id"]),
        "quantidade":  int(b["quantidade"]),
    }
    d["vendas"].append(nova)
    salvar(d)
    return jsonify({"ok": True}), 201

# ── VENDAS DO DIA (lançamento manual) ─────────────────────────────────────────
@app.route("/api/vendas_dia", methods=["GET"])
def list_vendas_dia():
    d = carregar()
    hoje = request.args.get("data", datetime.today().strftime("%Y-%m-%d"))
    vd = [v for v in d.get("vendas_dia",[]) if v.get("data") == hoje]
    return jsonify({"ok": True, "vendas_dia": vd})

@app.route("/api/vendas_dia", methods=["POST"])
def add_venda_dia():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or not b.get("descricao") or b.get("valor_total") is None:
        return jsonify({"ok": False, "erro": "campos obrigatórios: descricao, valor_total"}), 400
    nid = d["proximo_id"].get("venda_dia", 1)
    d["proximo_id"]["venda_dia"] = nid + 1
    hoje = datetime.today().strftime("%Y-%m-%d")
    novo = {
        "id":          nid,
        "data":        b.get("data", hoje),
        "descricao":   str(b["descricao"]).strip(),
        "valor_total": float(b["valor_total"]),
        "custo":       float(b.get("custo", 0)),
        "lucro":       round(float(b["valor_total"]) - float(b.get("custo", 0)), 2),
        "forma_pgto":  str(b.get("forma_pgto", "Dinheiro")),
        "obs":         str(b.get("obs", "")).strip(),
    }
    d["vendas_dia"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "venda_dia": novo}), 201

@app.route("/api/vendas_dia/<int:vid>", methods=["DELETE"])
def del_venda_dia(vid):
    d = carregar()
    antes = len(d.get("vendas_dia",[]))
    d["vendas_dia"] = [v for v in d.get("vendas_dia",[]) if v["id"] != vid]
    if len(d["vendas_dia"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── PIX ────────────────────────────────────────────────────────────────────────
@app.route("/api/pix", methods=["GET"])
def list_pix():
    d = carregar()
    hoje = request.args.get("data", datetime.today().strftime("%Y-%m-%d"))
    pix = [p for p in d.get("pix",[]) if p.get("data") == hoje]
    return jsonify({"ok": True, "pix": pix})

@app.route("/api/pix", methods=["POST"])
def add_pix():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or b.get("valor") is None:
        return jsonify({"ok": False, "erro": "campo obrigatório: valor"}), 400
    nid = d["proximo_id"].get("pix", 1)
    d["proximo_id"]["pix"] = nid + 1
    hoje = datetime.today().strftime("%Y-%m-%d")
    agora = datetime.now().strftime("%H:%M")
    novo = {
        "id":        nid,
        "data":      b.get("data", hoje),
        "hora":      agora,
        "valor":     float(b["valor"]),
        "remetente": str(b.get("remetente", "")).strip(),
        "descricao": str(b.get("descricao", "")).strip(),
        "status":    str(b.get("status", "Recebido")),
    }
    d["pix"].append(novo)
    salvar(d)
    return jsonify({"ok": True, "id": nid, "pix": novo}), 201

@app.route("/api/pix/<int:pid>", methods=["DELETE"])
def del_pix(pid):
    d = carregar()
    antes = len(d.get("pix",[]))
    d["pix"] = [p for p in d.get("pix",[]) if p["id"] != pid]
    if len(d["pix"]) == antes:
        return jsonify({"ok": False, "erro": "não encontrado"}), 404
    salvar(d)
    return jsonify({"ok": True})

# ── META ───────────────────────────────────────────────────────────────────────
@app.route("/api/meta", methods=["POST"])
def set_meta():
    d = carregar()
    b = request.get_json(force=True, silent=True)
    if not b or b.get("meta") is None:
        return jsonify({"ok": False, "erro": "campo obrigatório: meta"}), 400
    d["meta_mensal"] = float(b["meta"])
    salvar(d)
    return jsonify({"ok": True, "meta": d["meta_mensal"]})

# ── Relatório lucratividade diária ─────────────────────────────────────────────
@app.route("/api/relatorio/dia")
def relatorio_dia():
    d = carregar()
    data = request.args.get("data", datetime.today().strftime("%Y-%m-%d"))
    pm = {p["id"]: p for p in d["produtos"]}
    vm = [v for v in d["vendas"] if v["data"] == data]
    receita  = sum(v["quantidade"]*pm[v["produto_id"]]["preco"] for v in vm if v["produto_id"] in pm)
    custo    = sum(v["quantidade"]*pm[v["produto_id"]]["custo"] for v in vm if v["produto_id"] in pm)
    # Adicionar vendas_dia manuais
    vd = [v for v in d.get("vendas_dia",[]) if v.get("data") == data]
    receita += sum(v.get("valor_total",0) for v in vd)
    custo   += sum(v.get("custo",0) for v in vd)
    pix_dia  = sum(p["valor"] for p in d.get("pix",[]) if p.get("data") == data)
    lucro    = receita - custo
    return jsonify({
        "data":     data,
        "receita":  round(receita,2),
        "custo":    round(custo,2),
        "lucro":    round(lucro,2),
        "margem":   round(lucro/receita*100,1) if receita>0 else 0,
        "pix_dia":  round(pix_dia,2),
    })

@app.route("/api/health")
def health():
    return jsonify({"ok": True, "status": "online", "data": datetime.today().isoformat()})

if __name__ == "__main__":
    os.makedirs(DATA_DIR, exist_ok=True)
    print("🍫 Anna Browneria. ERP → http://localhost:5000")
    print(f"📁 Dados em: {DATA_FILE}")
    app.run(debug=True, port=5000)