-- BookIT: 05 – žemėlapio etiketės pusė
-- Importuokite per phpMyAdmin (db_bookit -> Import) VIENĄ kartą.
--
-- Žemėlapyje užvedus kambarį iššoka oranžinė etiketė. Kurioje kambario pusėje
-- ji rodoma, saugoma stulpelyje kambariai.etikete_puse ('kaire' arba 'desine').
-- Numatyta 'desine'. Administratorius vėliau galės keisti per administravimo skydelį.

ALTER TABLE `kambariai`
  ADD COLUMN IF NOT EXISTS `etikete_puse` VARCHAR(10) NOT NULL DEFAULT 'desine' AFTER `nuotraukos_url`;

-- Centrinė biblioteka: 211 -> kairė (kiti lieka dešinėje)
UPDATE `kambariai` SET `etikete_puse` = 'kaire' WHERE `bibliotekos_id` = 1 AND `kambario_nr` = '211';

-- Architektūros fakulteto skaitykla: dešinė (numatyta)

-- Jūreivystės mokslų skaitykla: 1 -> kairė, 2 -> dešinė (numatyta)
UPDATE `kambariai` SET `etikete_puse` = 'kaire' WHERE `bibliotekos_id` = 3 AND `kambario_nr` = '1';
