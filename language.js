// Keep each column in the same order as the supported system languages.
const languages=['zh','en','fr','ja','de','es'];
export const lang=(navigator.languages||[navigator.language]).map(tag=>tag.split('-')[0]).find(tag=>languages.includes(tag))||'en';
const pick=line=>line.split('|')[languages.indexOf(lang)];
export const ui=Object.fromEntries(Object.entries({
  start:'开始旅程|Start ride|Commencer|出発する|Fahrt starten|Comenzar',
  from:'从 % 出发|Start at %|Départ à %|% から出発|Start bei %|Desde %',
  window:'窗口模式|Window|Fenêtre|ウィンドウ|Fenster|Ventana',
  immersive:'进入全空间|Enter VR|Mode VR|VR に入る|VR starten|Entrar en RV',
  choose:'选择场景|Choose scene|Choisir une scène|シーンを選択|Szene wählen|Elegir escena',
  loading:'正在加载|Loading|Chargement|読み込み中|Laden|Cargando',
  unpack:'正在解压场景|Unpacking scenery|Décompression|展開中|Entpacken|Descomprimiendo',
  build:'正在搭建场景|Building the world|Création du monde|シーンを準備中|Welt wird aufgebaut|Preparando el mundo',
  ready:'已就绪，点击出发|Ready to ride|Prêt pour le départ|準備完了|Bereit zur Abfahrt|Todo listo para salir',
  retry:'重新加载|Retry|Réessayer|再試行|Neu laden|Reintentar',
  failed:'加载失败，请检查网络|Load failed. Check your connection.|Échec du chargement. Vérifiez votre connexion.|接続を確認してください|Laden fehlgeschlagen. Verbindung prüfen.|Error de carga. Comprueba tu conexión.',
  opening:'正在进入全空间…|Entering VR…|Ouverture du mode VR…|VR を起動中…|VR wird gestartet…|Entrando en RV…',
  confirm:'请戴好头显，查看系统提示|Put on your headset and check for a system prompt.|Mettez le casque et vérifiez les messages système.|ヘッドセットを装着し、システムの案内を確認してください|Headset aufsetzen und Systemhinweis prüfen|Ponte el visor y revisa el aviso del sistema.',
  cancel:'取消进入|Cancel|Annuler|キャンセル|Abbrechen|Cancelar',
  xrError:'全空间启动失败，请重试或选择窗口模式。|VR could not start. Retry or choose Window.|Échec du mode VR. Réessayez ou passez en mode fenêtre.|VR を起動できません。再試行するか、ウィンドウを選択してください。|VR-Start fehlgeschlagen. Erneut versuchen oder Fenster wählen.|No se pudo iniciar la RV. Reintenta o elige Ventana.',
  shaders:'正在预编译场景光影|Preparing lighting|Préparation de l’éclairage|ライティングの準備中|Beleuchtung wird vorbereitet|Preparando iluminación',
  warm:'正在准备双目画面|Preparing stereo views|Préparation de la vue 3D|立体表示の準備中|3D-Ansicht wird vorbereitet|Preparando la vista 3D',
  guide:'低头悬停操作。向下甩杖，下落结束即施法|Look down and hover to select. Flick down to cast at the end of the stroke.|Baissez la tête et maintenez la visée. Le sort part à la fin du geste vers le bas.|下を向き、杖を止めて選択。杖を振り下ろし終えると発動|Nach unten schauen und auf die Taste zielen. Der Zauber wirkt am Ende des Abschwungs.|Mira abajo y mantén la puntería. El hechizo se lanza al terminar el movimiento hacia abajo.',
  previous:'上一站|Previous|Précédent|前の駅|Zurück|Anterior',
  next:'下一站|Next|Suivant|次の駅|Weiter|Siguiente',
  pause:'暂停|Pause|Pause|一時停止|Pause|Pausa',
  resume:'继续|Resume|Reprendre|再開|Fortsetzen|Continuar',
  restart:'重来|Restart|Repartir|最初から|Neustart|Reiniciar',
  speed:'倍速|Speed|Vitesse|速度|Tempo|Velocidad',
  exit:'退出全空间|Exit VR|Quitter la VR|VR を終了|VR verlassen|Salir de RV',
  mute:'静音|Mute|Muet|消音|Stumm|Silenciar',
  unmute:'开声音|Unmute|Son|音を出す|Ton an|Activar',
  seconds:'秒|s|s|秒|s|s',
  route:'旅程|Scene|Scène|シーン|Szene|Escena',
  title:'霍格沃茨 · 魔法过山车|Hogwarts · Skyrail|Poudlard · Train magique|ホグワーツ・魔法列車|Hogwarts · Zauberbahn|Hogwarts · Tren mágico',
  quality:'画质|Quality|Qualité|画質|Qualität|Calidad',
  auto:'自动|Auto|Auto|自動|Auto|Auto',
  smooth:'流畅|Smooth|Fluide|軽量|Flüssig|Fluida',
  balanced:'均衡|Balanced|Équilibrée|標準|Ausgewogen|Equilibrada',
  high:'精细|High|Élevée|高画質|Hoch|Alta',
  lumos:'荧光闪烁|Wand Light|Lumière|光よ|Zauberstablicht|Luz de varita',
  protego:'盔甲护身|Shield Charm|Charme du Bouclier|守れ|Schildzauber|Encantamiento escudo',
  avis:'飞鸟群群|Flock of Birds|Vol d’oiseaux|鳥よ|Vogelschwarm|Bandada de aves',
  incendio:'火焰熊熊|Fire-Making Charm|Sortilège de feu|燃えよ|Feuerzauber|Hechizo de fuego',
  glacius:'冰冻咒|Freezing Charm|Sortilège de gel|凍れ|Gefrierzauber|Hechizo de hielo',
  patronus:'呼神护卫|Patronus Charm|Sortilège du Patronus|守護霊よ来たれ|Patronus-Zauber|Encantamiento patronus',
}).map(([key,line])=>[key,pick(line)]));

// The Chinese titles live with the scene timestamps in boarding.js.
const titles={
  en:'Hagrid’s Welcome|Steam Express|Flying Car|Acromantula|Through the Web|Silver Stag|Lakeside Village|Winged Horses|From the Deep|Giant Squid|Underground Harbour|Viaduct Dive|Hogwarts Castle|Courtyard|Portrait Gallery|Moving Stairs|Library|Castle Rooftops|Great Hall|Potions|Serpent Dungeon|Chamber of Secrets|Astronomy Tower|High Dive|Covered Bridge|Pumpkin Patch|Quidditch Pitch|Dragon Chase|Forest Run|Spider Cave|Giant Spider Nest|Night Forest|Magic Maze|Triwizard Cup|Moonlit Marsh|Car Reunion|Whomping Willow|Ghost Ship|Dementors|Hogsmeade|Fireworks|Back to the Station',
  fr:'Accueil de Hagrid|Train à vapeur|Voiture volante|Acromentule|Dans la toile|Cerf argenté|Village du lac|Chevaux ailés|Des profondeurs|Calmar géant|Port souterrain|Plongée du viaduc|Château de Poudlard|Cour intérieure|Galerie des portraits|Escaliers mobiles|Bibliothèque|Toits du château|Grande Salle|Potions|Donjon du serpent|Chambre des secrets|Tour d’astronomie|Chute libre|Pont couvert|Potager|Terrain de Quidditch|Chasse au dragon|Course en forêt|Grotte des araignées|Nid géant|Forêt nocturne|Labyrinthe magique|Coupe des Trois Sorciers|Marais au clair de lune|Retrouvailles|Saule cogneur|Navire fantôme|Détraqueurs|Pré-au-Lard|Feux d’artifice|Retour à la gare',
  ja:'ハグリッドのお迎え|蒸気機関車|空飛ぶ車|巨大グモ|クモの巣を抜けて|銀色の牡鹿|湖畔の村|天馬の群れ|湖底からの客|巨大イカ|地下の港|高架橋から急降下|ホグワーツ城|中庭|肖像画の回廊|動く階段|図書館|城の屋根|大広間|魔法薬学|蛇の地下牢|秘密の部屋|天文塔|急降下|屋根付き橋|カボチャ畑|クィディッチ競技場|ドラゴンの追跡|森を駆ける|クモの洞窟|巨大グモの巣|夜の森|魔法の迷路|三大魔法学校対抗試合|月夜の湿地|空飛ぶ車との再会|暴れ柳|幽霊船|吸魂鬼|ホグズミード|魔法の花火|駅に戻る',
  de:'Hagrids Empfang|Dampfexpress|Fliegendes Auto|Acromantula|Durchs Netz|Silberhirsch|Dorf am See|Flügelpferde|Aus der Tiefe|Riesenkalmar|Unterirdischer Hafen|Viaduktsturz|Schloss Hogwarts|Innenhof|Porträtgalerie|Bewegliche Treppen|Bibliothek|Schlossdächer|Große Halle|Zaubertränke|Schlangenverlies|Kammer des Schreckens|Astronomieturm|Sturzflug|Holzbrücke|Kürbisfeld|Quidditch-Feld|Drachenjagd|Waldfahrt|Spinnenhöhle|Riesenspinnennest|Nachtwald|Zauberlabyrinth|Trimagischer Pokal|Mondlichtmoor|Wiedersehen|Peitschende Weide|Geisterschiff|Dementoren|Hogsmeade|Feuerwerk|Zurück zum Bahnhof',
  es:'Bienvenida de Hagrid|Tren de vapor|Coche volador|Acromántula|La telaraña|Ciervo plateado|Aldea del lago|Caballos alados|Desde el fondo|Calamar gigante|Puerto subterráneo|Caída del viaducto|Castillo de Hogwarts|Patio|Galería de retratos|Escaleras móviles|Biblioteca|Tejados del castillo|Gran Comedor|Pociones|Mazmorra de la serpiente|Cámara secreta|Torre de Astronomía|Caída libre|Puente cubierto|Calabazas|Campo de quidditch|Persecución del dragón|Carrera por el bosque|Cueva de arañas|Nido de arañas|Bosque nocturno|Laberinto mágico|Copa de los Tres Magos|Pantano bajo la luna|Reencuentro|Sauce boxeador|Barco fantasma|Dementores|Hogsmeade|Fuegos artificiales|Vuelta a la estación',
};
export const sceneNames=titles[lang]?.split('|');
