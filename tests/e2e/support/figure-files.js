'use strict';

/* The four figure-only scripts load on the first figure paint
   (docs/designs/characters.md, Lazy figure loading). A spec that paints a
   standing figure, previews a figure layer or reads FB.portraitFigure,
   FB.portraitAnatomy, FB.portraitArms or FB.figurePose waits for them first,
   once per page load: without them a paper doll is only a placeholder, a
   figure preview has no figure layers and a figure look has no pose.
   openGame and openGameWithMods are the usual openers with that wait. */
const navigation = require('./game/navigation');
const storedMod = require('./game/stored-mod');

async function loadFigureFiles(page) {
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.figureFiles.load(function (error) { if (error) reject(error); else resolve(); });
    });
  });
}

async function openGame(page, testInfo) {
  await navigation.openGame(page, testInfo);
  await loadFigureFiles(page);
}

async function openGameWithMods(page, testInfo, modTexts, options) {
  await storedMod.openGameWithMods(page, testInfo, modTexts, options);
  await loadFigureFiles(page);
}

module.exports = {
  loadFigureFiles:loadFigureFiles,
  openGame:openGame,
  openGameWithMods:openGameWithMods
};
