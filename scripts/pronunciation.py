"""Adjust the speech input only. The board and audio index use the original text."""
import re

AFFECTED = re.compile(r"\b(?:rival(?:es)?|peón|peones|torres?|enroc(?:aste|ó|ar))\b", re.I)


def for_daniela(phonemes):
    # eSpeak uses r for the trill and ɾ for a tap. Give the trill more
    # duration in these words, without changing unrelated r sounds.
    line = re.sub(r"(?<!\w)riβˈal(es)?(?!\w)", r"rriβˈal\1", phonemes)
    line = re.sub(r"(?<!\w)tˈore(s)?(?!\w)", r"tˈorre\1", line)
    # After n Spanish writes a single r, but still uses the trill.
    line = line.replace("enrokˈ", "enrrokˈ")
    # Preserve stress on o, give the e its own beat. Before p or b eSpeak
    # may assimilate the final n to m.
    return re.sub(r"(?<!\w)peˈo(nes|[nmŋ])(?!\w)", r"pˌe ˈo\1", line)


def speech_input(text, sentences):
    if not AFFECTED.search(text):
        return [text]
    lines = ["".join(sentence) for sentence in sentences]
    adjusted = [for_daniela(line) for line in lines]
    count = sum(len(re.findall(r"rriβˈal|tˈorre|pˌe ˈo|enrrokˈ", s)) for s in adjusted)
    if count != len(AFFECTED.findall(text)):
        raise ValueError(f"Verificar fonemas para {text!r}: {lines!r}")
    # A complete phoneme block per sentence preserves the original prosody
    # and prevents another spelling-to-sound pass.
    return ["[[" + line + "]]" for line in adjusted]
