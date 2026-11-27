import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { signAccessToken, verifyAccessToken } from './crypto.util';

export interface DemoAccountRecord {
  id: string;
  email: string;
  fullName: string;
  initials: string;
  jobTitle: string;
  role: 'DSI_ADMIN' | 'ARMATEUR_FLOTTE' | 'DONNEUR_ORDRE' | 'AGENT_TERRAIN';
  organization: string;
  sapErpType: 'S4HANA' | 'SAP_B1';
  corridorFocus: string;
}

export const DEMO_ACCOUNTS: DemoAccountRecord[] = [
  {
    id: 'usr-dsi-01',
    email: 'm.dicko@safirconsulting.net',
    fullName: 'Mohamed DICKO (DSI Tour de Contrôle — S/4HANA)',
    initials: 'MD',
    jobTitle: 'Solution Architect · DSI & SAP BTP',
    role: 'DSI_ADMIN',
    organization: 'SAFIR Consulting · Hub Bamako',
    sapErpType: 'S4HANA',
    corridorFocus: '5 Corridors UEMOA',
  },
  {
    id: 'usr-arm-01',
    email: 'exploitation@sogetra-mali.ml',
    fullName: 'Amadou COULIBALY (Armateur Flotte — S/4HANA)',
    initials: 'AC',
    jobTitle: 'Directeur Exploitation & Chef de Parc',
    role: 'ARMATEUR_FLOTTE',
    organization: 'Sogetra Hydrocarbures & Conteneurs Mali',
    sapErpType: 'S4HANA',
    corridorFocus: 'DKR-BKO / ABJ-BKO',
  },
  {
    id: 'usr-arm-02',
    email: 'parc@mali-corridor.ml',
    fullName: 'Moussa DIARRA (Armateur Régional — SAP B1)',
    initials: 'MD',
    jobTitle: 'Responsable Flotte & Conformité HSE',
    role: 'ARMATEUR_FLOTTE',
    organization: 'Mali Corridor Containers SA',
    sapErpType: 'SAP_B1',
    corridorFocus: 'ABJ-BKO / LFW-BKO',
  },
  {
    id: 'usr-do-01',
    email: 'f.keita@totalenergies.ml',
    fullName: 'Fatoumata KEÏTA (Donneur d’Ordre — S/4HANA)',
    initials: 'FK',
    jobTitle: 'Directrice Supply Chain & Dépôts',
    role: 'DONNEUR_ORDRE',
    organization: 'TotalEnergies Marketing Mali',
    sapErpType: 'S4HANA',
    corridorFocus: 'DKR-BKO / ABJ-BKO',
  },
  {
    id: 'usr-do-02',
    email: 'logistique@barrick-loulo.ml',
    fullName: 'Cheick Oumar SYLLA (Mine & Industrie — SAP B1)',
    initials: 'CS',
    jobTitle: 'Responsable Transit & Import Minier',
    role: 'DONNEUR_ORDRE',
    organization: 'Barrick Mining Loulo-Gounkoto',
    sapErpType: 'SAP_B1',
    corridorFocus: 'DKR-BKO / CKY-BKO',
  },
  {
    id: 'usr-pwa-01',
    email: 'poste.kidira@safir-transport.ml',
    fullName: 'Oumar TRAORÉ (Poste Contrôle & Chauffeur PWA)',
    initials: 'OT',
    jobTitle: 'Contrôleur Corridor / Tablette Piste & Douane',
    role: 'AGENT_TERRAIN',
    organization: 'Poste Frontière Kidira / Hub Sotuba',
    sapErpType: 'S4HANA',
    corridorFocus: 'DKR-BKO / ABJ-BKO',
  },
];

@Controller('auth')
export class AuthController {
  @Get('demo-accounts')
  getDemoAccounts() {
    return DEMO_ACCOUNTS;
  }

  @Post('login')
  login(@Body() body: { email?: string; password?: string }) {
    const email = (body?.email || '').trim().toLowerCase();
    const password = body?.password || '';

    if (!email || !password) {
      throw new BadRequestException('Email professionnel et mot de passe requis.');
    }

    const account = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === email);
    if (!account || (password !== 'Safir2026!' && password !== 'safir2026')) {
      throw new UnauthorizedException(
        'Identifiants invalides. Mot de passe démo standard : Safir2026!',
      );
    }

    const accessToken = signAccessToken({
      sub: account.id,
      email: account.email,
      role: account.role,
      fullName: account.fullName,
      organization: account.organization,
      sapErpType: account.sapErpType,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: 43200,
      user: account,
    };
  }

  @Get('me')
  me(@Headers('authorization') authHeader?: string) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Jeton Bearer manquant.');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = verifyAccessToken(token);
    if (!decoded) {
      throw new UnauthorizedException('Session expirée ou signature JWT invalide.');
    }
    const account = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === decoded.email.toLowerCase());
    if (!account) {
      throw new UnauthorizedException('Compte introuvable.');
    }
    return account;
  }
}
