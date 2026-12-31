"""Writes questions.json: household questions with answers worked out apart from the site's code.
Rates typed from S.R.O. 279(I)/2026, FCA and QTA from NEPRA's orders. Run: python3 tests/questions.py"""
import json
P=[(100,10.54,200),(200,13.01,300)]
U=[(100,22.44,275),(200,28.91,300),(300,33.10,350),(400,36.46,400),(500,38.95,500),(600,40.22,675),(700,41.85,675),(10**9,47.20,675)]
L=[(50,3.95),(100,7.74)]
FCA={"2026-03":(1.6274,1),"2026-04":(1.4235,1),"2026-05":(-0.0102,1),"2026-06":(1.1907,1),"2026-07":(0.3364,1),"2026-08":(0.7503,1),"2026-09":(2.0581,1),"2026-10":(1.1086,1),"2026-11":(2.3673,1),"2026-12":(2.86,0),"2027-01":(2.86,0),"2027-02":(2.86,0)}
Q={}
for m,v in {"2026-03":.3504,"2026-04":.3504,"2026-05":.3504,"2026-06":-1.9857,"2026-07":-1.9857,"2026-08":-1.9857,"2026-09":.5194,"2026-10":.5194,"2026-11":.5194,"2026-12":1.1948,"2027-01":1.1948,"2027-02":1.1948}.items(): Q[m]=v
def bill(u,kw,g,month=None,fu=None,fca=None,qta=None,phase="single"):
    if g=="protected" and u>200: g="unprotected"
    if g=="lifeline" and u>100: g="unprotected"
    if g=="protected": e=u*10.54 if u<=100 else 1054+(u-100)*13.01; f=kw*(200 if u<=100 else 300)
    elif g=="lifeline":
        e=u*(3.95 if u<=50 else 7.74); f=0; e=max(e,75 if phase=="single" else 150)
    else:
        r,x=[(r,x) for t,r,x in U if max(u,1)<=t][0]; e=u*r; f=kw*x
    a=0
    if month:
        fr,lag=FCA[month]; ex=g=="lifeline" and lag or (month=="2026-05" and g=="protected")
        a+=(0 if ex else fr*(fu if lag else u)); a+=0 if g=="lifeline" else Q[month]*u
    if fca is not None: a+=fca*u
    if qta is not None: a+=qta*u
    return round(e+f+a+1e-9,2)
low=[150,160,170,180,190,150]; hi=[250,310,280,190,170,220]; qs=[]
def ask(t,i,v): qs.append({"q":t,"input":i,"want":v})
b=lambda **k:k
for m in ["2026-12","2027-01","2027-02"]:
    ask(f"protected 150 in {m}",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth=m),bill(150,2,"protected",m))
for m,fu in [("2026-03",140),("2026-04",180),("2026-05",300),("2026-06",90),("2026-07",260),("2026-08",199),("2026-09",201),("2026-10",120),("2026-11",175)]:
    ask(f"unprotected 260 in {m}",b(units=260,sanctionedLoadKw=3,pastSixMonths=hi,billMonth=m,fcaMonthUnits=fu),bill(260,3,"unprotected",m,fu))
ask("protected, May refund left them out",b(units=180,sanctionedLoadKw=1,pastSixMonths=low,billMonth="2026-05",fcaMonthUnits=170),bill(180,1,"protected","2026-05",170))
ask("lifeline in October pays neither",b(units=45,sanctionedLoadKw=1,category="lifeline",billMonth="2026-10",fcaMonthUnits=44),bill(45,1,"lifeline","2026-10",44))
ask("crossing 200 in December",b(units=201,sanctionedLoadKw=2,pastSixMonths=low,billMonth="2026-12"),bill(201,2,"unprotected","2026-12"))
for u in [0,1,100,101,200,201,300,301,700,701]: ask(f"unprotected {u}",b(units=u,sanctionedLoadKw=2,pastSixMonths=hi),bill(u,2,"unprotected"))
for u in [0,100,101,200]: ask(f"protected {u}",b(units=u,sanctionedLoadKw=2,pastSixMonths=low),bill(u,2,"protected"))
ask("lifeline 3 phase none used",b(units=0,sanctionedLoadKw=1,category="lifeline",phase="three"),bill(0,1,"lifeline",phase="three"))
ask("load 1.5 kW",b(units=130,sanctionedLoadKw=1.5,pastSixMonths=low),bill(130,1.5,"protected"))
ask("negative FCA from the bill",b(units=250,sanctionedLoadKw=2,pastSixMonths=hi,fcaPerUnit=-1.25),bill(250,2,"unprotected",fca=-1.25))
ask("two readings",b(readings=[4210,4390],sanctionedLoadKw=2,pastSixMonths=low),bill(180,2,"protected"))
ask("two readings in January",b(readings=[4210,4390],sanctionedLoadKw=2,pastSixMonths=low,billMonth="2027-01"),bill(180,2,"protected","2027-01"))
R=lambda f:{"refuse":f}
ask("March 2027 not on file",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth="2027-03"),R("billMonth"))
ask("January 2026, older tariff",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth="2026-01"),R("billMonth"))
ask("March 2027 with the bill's own amounts",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth="2027-03",fcaPerUnit=1,qtaPerUnit=.5),bill(150,2,"protected",fca=1,qta=.5))
ask("October without August's units",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth="2026-10"),R("fcaMonthUnits"))
ask("month written badly",b(units=150,sanctionedLoadKw=2,pastSixMonths=low,billMonth="December"),R("billMonth"))
ask("meter rolled over",b(readings=[99950,120],sanctionedLoadKw=2,pastSixMonths=low),R("readings"))
ask("new home, 3 months",b(units=150,sanctionedLoadKw=2,pastSixMonths=[100,120,90]),R("pastSixMonths"))
ask("5 kW",b(units=150,sanctionedLoadKw=5,pastSixMonths=low),R("sanctionedLoadKw"))
json.dump(qs,open(__file__.replace(".py",".json"),"w"),indent=1); print(len(qs))
