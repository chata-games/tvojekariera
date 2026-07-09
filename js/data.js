export const ASSETS = {
  logo:"assets/logo.png", stadium:"assets/bg_stadium.png", pitch:"assets/bg_pitch.png", training:"assets/bg_training.png",
  avatars:["assets/avatar_1.png","assets/avatar_2.png","assets/avatar_3.png","assets/avatar_4.png"],
  ball:"assets/ball.png", scout:"assets/scout.png",
  trophies:{league:"assets/trophy_league.png",cup:"assets/trophy_cup.png",cl:"assets/trophy_cl.png",ws:"assets/trophy_ws.png",ballon:"assets/trophy_ballon.png"}
};
export const ATTRS = ["rychlost","střelba","přihrávky","obrana","chytání","fyzička"];
export const POSITIONS = {
  GK:{label:"Brankář", weights:{chytání:5,obrana:1,přihrávky:1,fyzička:1,rychlost:.7,střelba:.1}, moments:["Zákrok","Rozehrávka","Penalta"]},
  DEF:{label:"Obránce", weights:{obrana:4,fyzička:2,rychlost:1.4,přihrávky:1.2,střelba:.3,chytání:.1}, moments:["Skluz","Hlavička","Blok"]},
  MID:{label:"Záložník", weights:{přihrávky:4,fyzička:1.8,rychlost:1.3,obrana:1.1,střelba:1,chytání:.1}, moments:["Průniková přihrávka","Tempo hry","Střela z dálky"]},
  ATT:{label:"Útočník", weights:{střelba:4,rychlost:2,fyzička:1.3,přihrávky:1,obrana:.4,chytání:.1}, moments:["Samostatný únik","Zakončení","Presink"]}
};
export const STYLES = {
  ATT:[["Sniper",{střelba:5}],["Rychlík",{rychlost:5}],["Bomber",{fyzička:3,střelba:3}]],
  MID:[["Tvůrce hry",{přihrávky:5}],["Box-to-box",{fyzička:4,obrana:2}],["Režisér",{přihrávky:3,morálka:4}]],
  DEF:[["Stoper",{obrana:5}],["Ofenzivní bek",{rychlost:3,přihrávky:3}],["Lídr obrany",{obrana:3,morálka:4}]],
  GK:[["Reflexy",{chytání:5}],["Hra nohama",{přihrávky:4,chytání:2}],["Kapitán v rukavicích",{chytání:3,morálka:4}]]
};
export const CLUBS = [
  ["FC Kozlovice","TJ Modrá Lhota","Sokol Výsluní","Baník Rybníky","AFK Černý Most","Lokomotiva Hrádek","SK Borovany","Tatran Komín","Dynamo Louka","Sparta Praha B","Slavia Žižkov B","Meteor Kladivo"],
  ["Viktoria Sever","Bohemians Lesy","Dukla Mosty","Sigma Haná","Jablonec Naděje","Zbrojovka Východ","Hradec Orli","Pardubice Sprint","Teplice Sklo","Karviná Kov","Liberec Vlci","Plzeň Rezerva"],
  ["Sparta Praha","Slavia Praha","Viktoria Plzeň","Baník Ostrava","Mladá Boleslav","Olomouc Haná","Racing Vídeň","Dinamo Záhřebí","Legia Varšavka","Rapid Dunaj","Bruggy Modré","Basel Hora"],
  ["Real Madrigal","Manchester Modrý","Bayern Mnichovsko","Paris Saint-Jelen","Inter Milánoir","Juventus Turínka","Liverpool Rudí","Arsenal Kanóni","Barcelona Blau","Ajax Tulipán","Chelsea Králové","Dortmund Žlutí"]
];
export const STAR_NAMES = ["Cristiano Ronálek","Leo Messinka","Kylian Mbappík","Erling Hromland","Luka Modrák","Gigi Buffónek"];
export const TROPHY_LABELS = {league:"Liga",cup:"Pohár",cl:"Liga mistrů",ws:"Mistrovství světa",ballon:"Zlatý míč"};
