"""Which line belongs to which run this season. Coordinates are metres from (456500 E, 4499400 N), y pointing south."""
from geo import *
ID={w['id']:w['L'] for w in WAYS}
for e in OSM:
    if e['type']=='way' and e['id'] not in ID and len(e.get('geometry',[]))>1: ID[e['id']]=LineString(xy(e))
P=lambda x,y:(456500.0+x,4499400.0-y)
def man(*pts): return LineString([P(*p) for p in pts])
def way(i,rev=False): L=ID[i]; return LineString(list(L.coords)[::-1]) if rev else L
def cut(L,a=None,b=None):
    """The part of L between the points nearest to a and b."""
    s=0 if a is None else L.project(Point(P(*a))); t=L.length if b is None else L.project(Point(P(*b)))
    return substring(L,s,t)
def chain(*parts):
    c=[]
    for L in parts:
        q=list(L.coords)
        if c and np.hypot(c[-1][0]-q[0][0],c[-1][1]-q[0][1])<.5: q=q[1:]
        c+=q
    return LineString(c)
RD=way(1383474501); GM=way(1317321437); FW=way(1383474503)
CFG={
 # this season's names at the top of Park Peak
 'Redemption':[chain(FW,cut(RD,(2639,5328)))],
 'Free Will':[cut(RD,None,(2639,5328))],
 'Dream':[cut(GM,None,(2230,4520))],
 'Green Monster':[chain(way(1467192188),cut(GM,(2230,4520)))],
 'Dream Meadow':[chain(way(1383473540),way(1383473539))],
 'Clipper':[chain(way(1466227990),way(1466227991))],
 # redrawn from the photo and the winter satellite pictures: the public lines missed the real clearings
 'Hellcat':[man((3047,5445),(3068,5363),(3089,5268),(3107,5184),(3118,5110),(3137,5030))],
 'Nemesis':[man((3184,5490),(3205,5482),(3316,5447),(3389,5405),(3453,5368),(3516,5337),(3589,5322),(3663,5320),(3737,5322),(3805,5325))],
 'Papa Joe':[man((3491,5768),(3500,5742),(3548,5698),(3600,5642),(3648,5588),(3700,5535),(3760,5490),(3821,5445),(3874,5405),(3900,5378))],
 'Ophelia':[man((3738,5824),(3742,5795),(3775,5735),(3830,5665),(3890,5610),(3960,5560),(4040,5530),(4100,5495))],
 'Deep Enuf':[man((2590,5262),(2680,5240),(2800,5235),(2900,5215),(2980,5180),(3060,5140),(3105,5095))],
 'Catch All':[man((3045,5104),(3105,5090),(3140,5040),(3200,5012),(3360,5022),(3430,5045),(3510,5060),(3600,5064),(3685,5070),(3715,5105),(3742,5185),(3780,5280),(3830,5325),(3900,5368),(3985,5400),(4030,5440),(4060,5485),(4130,5487),(4180,5480),(4300,5480),(4390,5465),(4490,5435),(4600,5411),(4690,5425),(4795,5438))],
 'Pirate King':[way(1383473526)],
 # drawn under other names
 'Ottobahn':[way(261612416)],
 'Wide West':[man((2998,1165),(3003,1080),(3006,980),(3003,900),(2995,845))],
 'Deertrail':[way(261450430)],
 'Short Line':[chain(man((3935,3242),(3972,3229),(3992,3208)),way(1441700619))],
 # runs in several pieces
 'McHenry':[way(261451777),chain(way(1313893107),way(1321861964),way(1321861963))],
 'Lily':[way(261872568),way(261873486)],
 'Sultan Connection':[chain(way(1466227996),way(261451776))],
 'Trainer':[chain(way(1464182220),way(261611764))],
 'All Right':[chain(way(1441700643),way(1441700642),way(1441700641))],
 'Daylight':[chain(way(1441700622),way(1441676916),way(1441676917))],
 'Lady of the Lake':[chain(way(1313893104),way(1441700625),way(1441676920),way(1441676919))],
 'Mayflower Link':[way(1313893102)],
 'Road to Sultan':[chain(way(1466227992),way(1313893103))],
 'Pearl':[chain(way(261448828),way(1103600513))],
 'Webster':[chain(way(261448825),way(1103600507))],
 'Bluebell':[way(261872562),way(261872554)],
 'Custer':[chain(way(1410480430),way(1410480431),way(261873492))],
 'Hidden Treasure':[way(261871743),way(261871744)],
 # the resort's map: Boulder Bumps leaves Lost Boulder half way down and runs beside the lift, Lost Boulder keeps to its left
 'Gilt Edge':[chain(man((2376,2925),(2352,2931)),cut(BY['giltedge'][0]['L'],(2350,2933)))],
 'Lost Boulder':[chain(way(1464171395),cut(way(261871749),None,(908,3080)),way(261872569))],
 'Boulder Bumps':[cut(way(261871749),(920,3165))],
 # the resort's map: Solid Muldoon goes on to the lifts at the bottom, and Rosebud ends on it
 'Rosebud':[cut(way(261451469),None,(2916,1073))],
 'Solid Muldoon':[chain(BY['solidmuldoon'][0]['L'],man((2916,1126),(2916,1073),(2916,1014),(2926,973),(2939,926),(2941,873),(2937,832),(2941,808),(2956,761)))],
 'Lady Morgan Bowl':[chain(man((-889,3316),(-862,3299)),BY['ladymorganbowl'][0]['L'])],
 # Domingo starts at the top of Empire beside the lift; Empire Bowl is the open slope between the lift and Supreme
 'Domingo':[man((-1108,3530),(-1060,3523),(-1000,3515),(-930,3508),(-860,3510),(-800,3522),(-745,3538),(-695,3546))],
 'Empire Bowl':[man((-1082,3474),(-1030,3462),(-970,3456),(-915,3456),(-870,3458),(-800,3459),(-720,3458),(-650,3464),(-598,3486))],
 'Pinafore':[chain(BY['pinafore'][0]['L'],man((4880,3625),(4915,3603),(4950,3580)))],
 'Ontario':[chain(way(1079358014),way(261611767))],
 'Silver Buck':[chain(way(261872565),way(261872558),way(1079561218),way(1079561217))],
 'Trump':[way(261874743)],
 'Woodside':[chain(way(1077733742),way(1077733743),way(261873490))],
 'Perseverance Bowl':[man((2981,3979),(2989,3955),(2998,3931),(3009,3907),(3025,3883),(3046,3860),(3078,3831),(3101,3812),(3126,3794))],   # the open slope in the photo; the public line follows the forest beside it
 'Solace':[chain(way(261448817),cut(way(261447174),(-775,3642))),man((-256,3384),(-236,3374),(-217,3362),(-207,3354),(-199,3348))],   # one run: the short line over from Orion is only a way onto it, and it also meets Supreme
 'Deer Hollow':[way(261450433)],
 "Gnat's Eye":[way(261871745),way(1125360073)],
 'Jordanelle':[chain(way(261450434),way(369100745),way(369100741))],
 'Magnolia':[way(1383473532)],
 'Little Stick':[way(261451511),way(261451503)],
 'Silver Dollar':[chain(way(1079561237),way(1079561238),way(261451496))],
 'Olympia':[chain(way(1570216657),way(1570216658))],
 'Daly Chutes':[way(i) for i in [next(w['id'] for w in BY[f'dalychute{k}']) for k in range(1,9)]],
}
# terrain among trees or in open bowls: no cleared edge to trace, so the shape is approximate
FIXED={'Wide West':42}   # open teaching slope, width read off the photo
LOOSE={'Black Forest','Kebob','Peerless','Sunset Glade','Triangle Trees','Centennial','Margus','Guardsman Glade','Anchor Trees','Lady Morgan Bowl','X-Files','Zebra Trees','Lucky Bud','Yes You Do','Daly Bowl','Daly Chutes','Mayflower Chutes','Mayflower Bowl','Empire Bowl','Quincy Knoll','Perseverance Bowl','Seldom Seen','Conviction','Buckeye','Domingo'}
HWID={'Daly Chutes':6,'Mayflower Chutes':16,'Daly Bowl':14,'Mayflower Bowl':22,'Perseverance Bowl':16,'Empire Bowl':16,'Lady Morgan Bowl':18,'Conviction':22,'Buckeye':22,'Domingo':16,'Seldom Seen':14,'Quincy Knoll':18}
AREAS={
 'Son of Rattler':[(2878,2765),(2925,2815),(2985,2950),(3002,3080),(2962,3180),(2905,3275),(2882,3262),(2888,3100),(2872,2950)],
 "DT's Trees":[(1500,3552),(1552,3650),(1640,3530),(1720,3420),(1795,3240),(1745,3165),(1668,3290),(1608,3390),(1560,3450)],
 'Four Ply':[(1420,3082),(1508,3040),(1582,2988),(1618,2956),(1634,2922),(1648,2880),(1683,2834),(1752,2808),(1712,2880),(1680,2945),(1640,3005),(1560,3058),(1457,3099)],
 'Gumby Glade':[(1405,3302),(1475,3385),(1530,3398),(1600,3290),(1690,3130),(1735,3015),(1700,3025),(1640,3132),(1550,3165),(1470,3245)],
}
# where the resort's upper, middle and lower parts meet
SPLIT={
 'Homeward Bound':[(2178,3949),(1822,3862)],'Northern Light':[(2201,4281)],'Magnet':[(110,2950)],'Ontario':[(1749,3984)],'Silver Buck':[(1248,2959)],
 'Age of Reason':[(3930,4460),(4330,3950)],'Carbenite':[(3180,4680)],'Catch All':[(3405,5035)],'Clipper':[(2015,5020)],'Green Monster':[(3762,4714),(4320,3505)],
 'Supreme':[(-300,3330)],'Deer Hollow':[(3262,1009)],'Tug of War':[(5735,4262)],'Big Stick':[(2950,1660)],'Little Stick':[(2960,1650)],'Hill Yeah':[(6110,3885)],
}
OFFRUNS=collections.OrderedDict()
for o in OFF: OFFRUNS.setdefault(base(o['name']),dict(area=o['area'],diff=o['diff'],parts=[],moguls=False,glades=False)); r=OFFRUNS[base(o['name'])]; r['parts'].append(o['name']); r['moguls']|=o['moguls'] not in(None,'No',False); r['glades']|=o['glades'] not in(None,'No',False)
def runs():
    out=collections.OrderedDict()
    for n,r in OFFRUNS.items():
        L=CFG.get(n) or [w['L'] for w in BY.get(norm(n),[])]
        out[n]=dict(r,lines=L)
    return out
if __name__=='__main__':
    R=runs(); print(len(R),'missing:',[n for n,r in R.items() if not r['lines']])
    up=[(n,round(float(elev(*l.coords[0])-elev(*l.coords[-1])))) for n,r in R.items() for l in r['lines'] if elev(*l.coords[0])-elev(*l.coords[-1])<5]; print('not downhill:',up)
    print('closed loops:',[(n,round(l.length)) for n,r in R.items() for l in r['lines'] if Point(l.coords[0]).distance(Point(l.coords[-1]))<20])
