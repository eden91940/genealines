// The same first name from one language to another, for the figures of the tree (js/stats.js): one group per line, without accents.
// The first form is the key of the group, used in addresses: do not change it. The name shown is the form most used in the tree.
// "andrea/M": for men only (Andrea is Andrew in Italian, a woman's name in German).
const GROUPS = `john jean jehan johann johannes giovanni gianni hans joanni juan
mary marie maria
joan jeanne giovanna johanna giovannica jane juana
peter pierre pietro piero pedro
anthony antoine anthoine antonio anton antonino tonino antonin
francis francois francesco franz franco franciscus frank francisco
frances francoise francesca franziska francisca
joseph giuseppe josef peppino jose
josephine giuseppa giuseppina josepha josefa josephe josette josefina
catherine caterina catharina catterina katharina katherine kate catalina
anne anna annie ann hannah ana
margaret marguerite margherita margaretha margaritha margarethe margarita
antoinette antonia antonietta antonina toinette thoinette tonina
james jacques jacob jakob giacomo jaime santiago jacobo
stephen etienne stefano stephane stephan stefan esteban
philip philippe filippo philipp felipe
louis luigi alois luis ludwig
louise luigia luisa aloisia luisella
andrew andre andrea/M andreas andres
michael michel michele/M mickael miguel
angela angele
salvatore sauveur salvador
nicholas nicolas nicolo nicolaus niccolo nikolaus nicola/M
george georges georg giorgio jorge
elizabeth elisabeth elisabetta elisabetha elisa isabel
henry henri heinrich enrico enrique
vincent vincenzo vincente vicente
william guillaume guglielmo wilhelm guillermo
paul paolo pablo
pauline paola paolina paulette paula paulina
jerome girolamo gerolamo jeronimo
theresa therese teresa theresia theres
madeleine magdalena magdelaine magdeleine maddalena
thomas tommaso tomaso tomas
barbara barbe
benedict benedetto benoit benito benedikt
sebastian sebastien sebastiano bastien
rosalie rosalia
rose rosa
laurence/M laurent lorenzo lorenz lawrence
laura laure
gertrude gertrud gertraud geltrude gertrudis
charles carlo karl carl carlos
regina regine reine
helen helene helena elena
lucy lucie lucia
ursula ursule orsola
matthew matthieu mathieu matthaus matteo mateo
matthias mathias mattia matias
dominic dominique/M domenico dominik domingo
dominica dominique/F domenica dominga
leonard leonhard leonardo
leonarda leonarde
bartholomew barthelemy bartholomaus bartolomeo bartolome
martin martino
pascal pasquale pascual
raymond raimondo raimund raimundo ramon
cajetan gaetan gaetano cayetano
gaspard gaspare caspar kaspar jasper gaspar
balthazar balthasar baldassare baltasar
mark marc marco markus marcos
luke luc luca lukas
bernard bernardo bernhard
victor vittorio viktor
julius jules giulio julio
julia julie giulia
emily emilie emilia
robert roberto
edward edouard edoardo eduard eduardo
frederick frederic federico friedrich
clare claire chiara klara clara
agnes agnese ines`.split('\n').map(l => l.split(' '));
export const FIRST_NAMES = new Map(GROUPS.flatMap(([key, ...others]) => [key, ...others].map(x => [x, key.split('/')[0]])));
