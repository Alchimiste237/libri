<?php

namespace Database\Seeders;

/**
 * Original demo prose used to populate sample books. The real catalogue is
 * filled by authors uploading PDF/EPUB files.
 */
class DemoContent
{
    private const EN_PARAGRAPHS = [
        'In {place}, the day began the way it always did: slowly, then all at once. {name} stood at the window and counted the rooftops until the noise of the street rose to meet the light.',
        'There is a particular kind of silence that follows a decision. {name} had known it before, but never quite like this. The room seemed smaller, the air thinner, and every object in it seemed to be waiting.',
        'The notebook lay open on the table, its pages soft from use. What had begun as a few scattered notes about {theme} was becoming something larger, something that refused to stay inside the margins.',
        'People in {place} liked to say that patience was a form of courage. {name} was not sure about that, but the sentence stayed close, folded into the pocket along with a pencil and a receipt.',
        'By afternoon the rain had washed the dust from the leaves. {name} walked past the market, past the old clock that had stopped years ago and that nobody could bear to fix, thinking about {theme}.',
        'Every story in {place} carried two versions: the one told aloud and the one kept quietly between people who trusted each other. {name} was learning to listen for the second.',
        'It was not a grand beginning. There was no music, no crowd, no announcement. Just a hand reaching for a pen, and the small, stubborn decision to write things down.',
        'When the lamp was finally turned off, the room held the shape of the day for a moment longer. {name} slept, and in the morning the work was still there, waiting, no longer frightening.',
    ];

    private const FR_PARAGRAPHS = [
        'À {place}, la journée commençait comme toujours : lentement, puis d’un seul coup. {name} se tenait près de la fenêtre et comptait les toits jusqu’à ce que le bruit de la rue monte à la rencontre de la lumière.',
        'Il existe un silence particulier qui suit une décision. {name} l’avait déjà connu, mais jamais tout à fait comme cela. La pièce semblait plus petite, l’air plus mince, et chaque objet paraissait attendre.',
        'Le carnet était ouvert sur la table, ses pages usées par les doigts. Ce qui avait commencé par quelques notes dispersées sur {theme} devenait quelque chose de plus vaste, qui refusait de rester dans les marges.',
        'Les gens de {place} aimaient dire que la patience était une forme de courage. {name} n’en était pas certain, mais la phrase restait tout près, pliée dans la poche avec un crayon et un reçu.',
        'L’après-midi, la pluie avait lavé la poussière des feuilles. {name} passa devant le marché, devant la vieille horloge arrêtée depuis des années que personne n’osait réparer, en pensant à {theme}.',
        'Chaque histoire à {place} portait deux versions : celle que l’on racontait à voix haute et celle que l’on gardait entre gens de confiance. {name} apprenait à écouter la seconde.',
        'Ce ne fut pas un grand commencement. Il n’y eut ni musique, ni foule, ni annonce. Seulement une main qui cherche un stylo et la petite décision obstinée d’écrire les choses.',
        'Quand la lampe s’éteignit enfin, la pièce garda un instant la forme de la journée. {name} dormit, et au matin le travail était encore là, patient, moins effrayant.',
    ];

    private const EN_TITLES = [
        'A Quiet Beginning',
        'The Notebook',
        'What the Rain Left',
        'A Room of Decisions',
        'The Long Way Home',
        'Paper and Patience',
        'Between Two Mornings',
        'What We Carry',
        'After the Lamp Goes Out',
    ];

    private const FR_TITLES = [
        'Un commencement discret',
        'Le carnet',
        'Ce que la pluie a laissé',
        'Une chambre de décisions',
        'Le long chemin du retour',
        'Papier et patience',
        'Entre deux matins',
        'Ce que nous portons',
        'Quand la lampe s’éteint',
    ];

    /**
     * @return array<int, array{title: string, content: string}>
     */
    public static function chapters(
        string $language,
        string $protagonist,
        string $place,
        string $theme,
        int $offset = 0
    ): array {
        $paragraphs = $language === 'fr' ? self::FR_PARAGRAPHS : self::EN_PARAGRAPHS;
        $titles = $language === 'fr' ? self::FR_TITLES : self::EN_TITLES;
        $count = count($paragraphs);

        $replace = fn (string $text) => str_replace(
            ['{name}', '{place}', '{theme}'],
            [$protagonist, $place, $theme],
            $text
        );

        $chapters = [];

        for ($chapter = 0; $chapter < 3; $chapter++) {
            $body = [];

            for ($line = 0; $line < 3; $line++) {
                $index = ($offset + $chapter * 2 + $line * 3) % $count;
                $body[] = $replace($paragraphs[$index]);
            }

            $chapters[] = [
                'title' => $titles[($offset + $chapter) % count($titles)],
                'content' => implode("\n\n", $body),
            ];
        }

        return $chapters;
    }
}
