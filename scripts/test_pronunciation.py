import unittest
from pronunciation import for_daniela, speech_input


class Pronunciation(unittest.TestCase):
    def test_chess_terms(self):
        line = "ˌenrokˈaste, la tˈore atˈaka al peˈon ðel riβˈal."
        self.assertEqual(for_daniela(line), "ˌenrrokˈaste, la tˈorre atˈaka al pˌe ˈon ðel rriβˈal.")
        self.assertEqual(for_daniela("peˈones tˈores riβˈales peˈom"), "pˌe ˈones tˈorres rriβˈales pˌe ˈom")
        self.assertEqual(for_daniela("ˌenrokˈo ˌenrokˈaɾ"), "ˌenrrokˈo ˌenrrokˈaɾ")

    def test_preserve_sentence_boundaries(self):
        self.assertEqual(speech_input("Enrocaste. Mirá.", ["ˌenrokˈaste.", "miɾˈa."]),
                         ["[[ˌenrrokˈaste.]]", "[[miɾˈa.]]"])
        self.assertEqual(speech_input("Mirá tu rey.", []), ["Mirá tu rey."])
        with self.assertRaises(ValueError):
            speech_input("El rival.", ["el diβˈal."])


if __name__ == "__main__":
    unittest.main()
