// The same first name from one language to another, for the figures of the tree (js/stats.js): one group per line, without accents.
// The first form is the key of the group, used in addresses: do not change it. The name shown is the form most used in the tree.
// "andrea/M": for men only (Andrea is Andrew in Italian, a woman's name in German).
const GROUPS = `john jean jehan johann johannes giovanni gianni hans joanni
mary marie maria
joan jeanne giovanna johanna giovannica jane
peter pierre pietro piero pedro
anthony antoine anthoine antonio anton antonino tonino antonin
francis francois francesco franz franco franciscus frank
frances francoise francesca franziska francisca
joseph giuseppe josef peppino jose
josephine giuseppa giuseppina josepha josefa josephe josette
catherine caterina catharina catterina katharina katherine kate
anne anna annie ann hannah
margaret marguerite margherita margaretha margaritha margarethe
antoinette antonia antonietta antonina toinette thoinette tonina
james jacques jacob jakob giacomo
stephen etienne stefano stephane stephan stefan
philip philippe filippo philipp
louis luigi alois luis ludwig
louise luigia luisa aloisia luisella
andrew andre andrea/M andreas
michael michel michele/M mickael
angela angele
salvatore sauveur salvador
nicholas nicolas nicolo nicolaus niccolo nikolaus nicola/M
george georges georg giorgio
elizabeth elisabeth elisabetta elisabetha elisa
henry henri heinrich enrico
vincent vincenzo vincente
william guillaume guglielmo wilhelm
paul paolo
pauline paola paolina paulette paula
jerome girolamo gerolamo
theresa therese teresa theresia theres
madeleine magdalena magdelaine magdeleine maddalena
thomas tommaso tomaso
barbara barbe
benedict benedetto benoit benito benedikt
sebastian sebastien sebastiano bastien
rosalie rosalia
rose rosa
laurence/M laurent lorenzo lorenz lawrence
laura laure
gertrude gertrud gertraud geltrude
charles carlo karl carl
regina regine reine
helen helene helena elena
lucy lucie lucia
ursula ursule orsola
matthew matthieu mathieu matthaus matteo
matthias mathias mattia
dominic dominique/M domenico dominik
dominica dominique/F domenica
leonard leonhard leonardo
leonarda leonarde
bartholomew barthelemy bartholomaus bartolomeo
martin martino
pascal pasquale
raymond raimondo raimund
cajetan gaetan gaetano
gaspard gaspare caspar kaspar jasper
balthazar balthasar baldassare
mark marc marco markus
luke luc luca lukas
bernard bernardo bernhard
victor vittorio viktor
julius jules giulio
julia julie giulia
emily emilie emilia
robert roberto
edward edouard edoardo eduard
frederick frederic federico friedrich
clare claire chiara klara clara
agnes agnese`.split('\n').map(l => l.split(' '));
export const FIRST_NAMES = new Map(GROUPS.flatMap(([key, ...others]) => [key, ...others].map(x => [x, key.split('/')[0]])));
