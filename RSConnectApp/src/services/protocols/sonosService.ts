/**
 * Sonos Audio Integration Service
 * Multi-room audio system control and streaming
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EventEmitter } from 'events';

export interface SonosDevice {
  id: string;
  name: string;
  roomName: string;
  deviceType: 'speaker' | 'soundbar' | 'subwoofer' | 'surround' | 'bridge';
  model: string;
  softwareVersion: string;
  serialNumber: string;
  macAddress: string;
  ipAddress: string;
  capabilities: SonosCapabilities;
  groupId?: string;
  isGroupCoordinator: boolean;
  volume: number;
  muted: boolean;
  online: boolean;
  lastSeen: Date;
  batteryLevel?: number;
  wifiSignalStrength: number;
}

export interface SonosCapabilities {
  audioClip: boolean;
  audioFormats: string[];
  crossfade: boolean;
  fixedVolume: boolean;
  htSaturation: boolean;
  playback: boolean;
  playbackArchive: boolean;
  playbackMetadata: boolean;
  trueplay: boolean;
  voiceControl: boolean;
  airPlay: boolean;
  lineIn: boolean;
  microphone: boolean;
  bassExtension: boolean;
  nightMode: boolean;
  speechEnhancement: boolean;
}

export interface SonosGroup {
  id: string;
  name: string;
  coordinatorId: string;
  playerIds: string[];
  playbackState: 'PLAYBACK_STATE_PLAYING' | 'PLAYBACK_STATE_PAUSED' | 'PLAYBACK_STATE_STOPPED' | 'PLAYBACK_STATE_BUFFERING';
  muted: boolean;
  volume: number;
  settings: {
    crossfade: boolean;
    shuffle: boolean;
    repeat: boolean;
    repeatOne: boolean;
  };
}

export interface SonosPlaybackState {
  playbackState: 'PLAYBACK_STATE_PLAYING' | 'PLAYBACK_STATE_PAUSED' | 'PLAYBACK_STATE_STOPPED' | 'PLAYBACK_STATE_BUFFERING';
  positionMillis: number;
  playModes: {
    crossfade: boolean;
    repeat: boolean;
    repeatOne: boolean;
    shuffle: boolean;
  };
  availablePlaybackActions: string[];
  queueVersion: string;
  itemId?: string;
}

export interface SonosTrack {
  id: string;
  name: string;
  artist: string;
  album: string;
  albumArtUri?: string;
  durationMillis: number;
  explicit: boolean;
  service: {
    name: string;
    id: string;
    objectId: string;
  };
  imageUrl?: string;
  tags: {
    canAddToFavorites?: boolean;
    canSkip?: boolean;
  };
}

export interface SonosPlaylist {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  trackCount: number;
  owner: string;
  type: 'USER_PLAYLIST' | 'SONOS_PLAYLIST' | 'IMPORTED_PLAYLIST';
  service: {
    name: string;
    id: string;
  };
}

export interface SonosFavorite {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  type: 'TRACK' | 'ALBUM' | 'ARTIST' | 'PLAYLIST' | 'RADIO_STATION' | 'PODCAST';
  service: {
    name: string;
    id: string;
    objectId: string;
  };
}

export interface SonosAudioSource {
  id: string;
  name: string;
  type: 'lineIn' | 'airPlay' | 'spotify' | 'appleMusic' | 'amazonMusic' | 'pandora' | 'radioStation' | 'podcast';
  available: boolean;
  connected: boolean;
  deviceId?: string;
  streamUrl?: string;
  metadata?: {
    title?: string;
    artist?: string;
    album?: string;
    imageUrl?: string;
  };
}

export interface SonosSubscription {
  id: string;
  eventType: 'playback' | 'playbackMetadata' | 'volume' | 'groups' | 'groupVolume';
  callbackUrl: string;
  subscriptionTimeout: number;
}

export interface SonosHousehold {
  id: string;
  groups: SonosGroup[];
  players: SonosDevice[];
}

export interface SonosSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  householdId: string;
  scope: string[];
}

export interface SonosAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
}

class SonosService extends EventEmitter {
  private session: SonosSession | null = null;
  private household: SonosHousehold | null = null;
  private devices: Map<string, SonosDevice> = new Map();
  private groups: Map<string, SonosGroup> = new Map();
  private playlists: Map<string, SonosPlaylist> = new Map();
  private favorites: SonosFavorite[] = [];
  private subscriptions: Map<string, SonosSubscription> = new Map();
  private isInitialized: boolean = false;
  private polling: boolean = false;
  private pollInterval: NodeJS.Timeout | null = null;

  private readonly SONOS_API_URL = 'https://api.ws.sonos.com/control/api/v1';
  private readonly OAUTH_URL = 'https://api.sonos.com/login/v3/oauth';

  constructor() {
    super();
    this.loadCachedData();
  }

  /**
   * Initialize OAuth authentication flow
   */
  public async initializeOAuth(config: SonosAuthConfig): Promise<string> {
    try {
      const authUrl = new URL(`${this.OAUTH_URL}/authorize`);
      authUrl.searchParams.append('client_id', config.clientId);
      authUrl.searchParams.append('response_type', 'code');
      authUrl.searchParams.append('redirect_uri', config.redirectUri);
      authUrl.searchParams.append('scope', config.scopes.join(' '));
      authUrl.searchParams.append('state', Date.now().toString());

      return authUrl.toString();
    } catch (error) {
      console.error('Failed to initialize OAuth:', error);
      throw error;
    }
  }

  /**
   * Complete OAuth flow with authorization code
   */
  public async completeOAuth(authCode: string, config: SonosAuthConfig): Promise<boolean> {
    try {
      const response = await fetch(`${this.OAUTH_URL}/access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: authCode,
          redirect_uri: config.redirectUri,
        }),
      });

      if (!response.ok) {
        throw new Error('OAuth token exchange failed');
      }

      const tokenData = await response.json();

      if (tokenData.access_token) {
        this.session = {
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
          householdId: '',
          scope: tokenData.scope?.split(' ') || [],
        };

        // Get household information
        await this.getHouseholds();
        this.isInitialized = true;
        await this.saveCachedData();
        return true;
      }

      throw new Error('Invalid authentication response');
    } catch (error) {
      console.error('Failed to complete OAuth:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  public async refreshAccessToken(config: SonosAuthConfig): Promise<boolean> {
    try {
      if (!this.session?.refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch(`${this.OAUTH_URL}/access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.session.refreshToken,
        }),
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const tokenData = await response.json();

      if (tokenData.access_token) {
        this.session.accessToken = tokenData.access_token;
        if (tokenData.refresh_token) {
          this.session.refreshToken = tokenData.refresh_token;
        }
        this.session.expiresAt = new Date(Date.now() + tokenData.expires_in * 1000);

        await this.saveCachedData();
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to refresh token:', error);
      return false;
    }
  }

  /**
   * Get household information
   */
  public async getHouseholds(): Promise<SonosHousehold[]> {
    try {
      if (!this.session) {
        throw new Error('Not authenticated');
      }

      const response = await this.makeAuthenticatedRequest('/households');

      if (!response.ok) {
        throw new Error('Failed to get households');
      }

      const data = await response.json();
      const households: SonosHousehold[] = [];

      if (data.households && data.households.length > 0) {
        for (const householdData of data.households) {
          const household = await this.getHouseholdDetails(householdData.id);
          households.push(household);
          
          // Use first household as default
          if (!this.household) {
            this.household = household;
            this.session.householdId = household.id;
          }
        }
      }

      await this.saveCachedData();
      return households;
    } catch (error) {
      console.error('Failed to get households:', error);
      return this.household ? [this.household] : [];
    }
  }

  /**
   * Get detailed household information including groups and players
   */
  public async getHouseholdDetails(householdId: string): Promise<SonosHousehold> {
    try {
      const [groupsResponse, playersResponse] = await Promise.all([
        this.makeAuthenticatedRequest(`/households/${householdId}/groups`),
        this.makeAuthenticatedRequest(`/households/${householdId}/players`)
      ]);

      if (!groupsResponse.ok || !playersResponse.ok) {
        throw new Error('Failed to get household details');
      }

      const [groupsData, playersData] = await Promise.all([
        groupsResponse.json(),
        playersResponse.json()
      ]);

      const groups: SonosGroup[] = [];
      const players: SonosDevice[] = [];

      // Process groups
      if (groupsData.groups) {
        groupsData.groups.forEach((groupData: any) => {
          const group = this.parseGroupData(groupData);
          groups.push(group);
          this.groups.set(group.id, group);
        });
      }

      // Process players
      if (playersData.players) {
        playersData.players.forEach((playerData: any) => {
          const player = this.parsePlayerData(playerData);
          players.push(player);
          this.devices.set(player.id, player);
        });
      }

      const household: SonosHousehold = {
        id: householdId,
        groups,
        players,
      };

      await this.saveCachedData();
      return household;
    } catch (error) {
      console.error('Failed to get household details:', error);
      throw error;
    }
  }

  /**
   * Playback control
   */
  public async play(groupId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback/play`, {
        method: 'POST',
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to play:', error);
      return false;
    }
  }

  public async pause(groupId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback/pause`, {
        method: 'POST',
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to pause:', error);
      return false;
    }
  }

  public async next(groupId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback/skipToNext`, {
        method: 'POST',
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to skip to next:', error);
      return false;
    }
  }

  public async previous(groupId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback/skipToPrevious`, {
        method: 'POST',
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to skip to previous:', error);
      return false;
    }
  }

  public async seek(groupId: string, positionMillis: number): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback/seek`, {
        method: 'POST',
        body: JSON.stringify({ positionMillis }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to seek:', error);
      return false;
    }
  }

  /**
   * Volume control
   */
  public async setGroupVolume(groupId: string, volume: number): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/groupVolume`, {
        method: 'POST',
        body: JSON.stringify({ volume: Math.max(0, Math.min(100, volume)) }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to set group volume:', error);
      return false;
    }
  }

  public async setPlayerVolume(playerId: string, volume: number): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/players/${playerId}/playerVolume`, {
        method: 'POST',
        body: JSON.stringify({ volume: Math.max(0, Math.min(100, volume)) }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to set player volume:', error);
      return false;
    }
  }

  public async muteGroup(groupId: string, muted: boolean): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/groupVolume/mute`, {
        method: 'POST',
        body: JSON.stringify({ muted }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to mute group:', error);
      return false;
    }
  }

  public async mutePlayer(playerId: string, muted: boolean): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/players/${playerId}/playerVolume/mute`, {
        method: 'POST',
        body: JSON.stringify({ muted }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to mute player:', error);
      return false;
    }
  }

  /**
   * Group management
   */
  public async createGroup(playerIds: string[], musicServiceAccounts?: any[]): Promise<string | null> {
    try {
      const response = await this.makeAuthenticatedRequest('/groups/createGroup', {
        method: 'POST',
        body: JSON.stringify({ playerIds, musicServiceAccounts }),
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.ok) {
        const data = await response.json();
        return data.groupId || null;
      }

      return null;
    } catch (error) {
      console.error('Failed to create group:', error);
      return null;
    }
  }

  public async modifyGroup(groupId: string, playerIdsToAdd: string[], playerIdsToRemove: string[]): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/modifyGroupMembers`, {
        method: 'POST',
        body: JSON.stringify({ playerIdsToAdd, playerIdsToRemove }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to modify group:', error);
      return false;
    }
  }

  /**
   * Music library and favorites
   */
  public async getFavorites(): Promise<SonosFavorite[]> {
    try {
      if (!this.session?.householdId) {
        throw new Error('No household selected');
      }

      const response = await this.makeAuthenticatedRequest(`/households/${this.session.householdId}/favorites`);

      if (!response.ok) {
        throw new Error('Failed to get favorites');
      }

      const data = await response.json();
      const favorites: SonosFavorite[] = [];

      if (data.favorites) {
        data.favorites.forEach((favoriteData: any) => {
          const favorite = this.parseFavoriteData(favoriteData);
          favorites.push(favorite);
        });
      }

      this.favorites = favorites;
      await this.saveCachedData();
      return favorites;
    } catch (error) {
      console.error('Failed to get favorites:', error);
      return this.favorites;
    }
  }

  public async getPlaylists(): Promise<SonosPlaylist[]> {
    try {
      if (!this.session?.householdId) {
        throw new Error('No household selected');
      }

      const response = await this.makeAuthenticatedRequest(`/households/${this.session.householdId}/playlists`);

      if (!response.ok) {
        throw new Error('Failed to get playlists');
      }

      const data = await response.json();
      const playlists: SonosPlaylist[] = [];

      if (data.playlists) {
        data.playlists.forEach((playlistData: any) => {
          const playlist = this.parsePlaylistData(playlistData);
          playlists.push(playlist);
          this.playlists.set(playlist.id, playlist);
        });
      }

      await this.saveCachedData();
      return playlists;
    } catch (error) {
      console.error('Failed to get playlists:', error);
      return Array.from(this.playlists.values());
    }
  }

  /**
   * Load and play content
   */
  public async loadFavorite(groupId: string, favoriteId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/favorites`, {
        method: 'POST',
        body: JSON.stringify({ favoriteId, action: 'REPLACE_QUEUE', playOnCompletion: true }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to load favorite:', error);
      return false;
    }
  }

  public async loadPlaylist(groupId: string, playlistId: string): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playlists`, {
        method: 'POST',
        body: JSON.stringify({ playlistId, action: 'REPLACE_QUEUE', playOnCompletion: true }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to load playlist:', error);
      return false;
    }
  }

  public async loadStream(groupId: string, streamUrl: string, metadata?: any): Promise<boolean> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/audioClip`, {
        method: 'POST',
        body: JSON.stringify({ 
          streamUrl, 
          metadata,
          playOnCompletion: true 
        }),
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      console.error('Failed to load stream:', error);
      return false;
    }
  }

  /**
   * Get current playback status
   */
  public async getPlaybackStatus(groupId: string): Promise<SonosPlaybackState | null> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playback`);

      if (response.ok) {
        const data = await response.json();
        return this.parsePlaybackState(data);
      }

      return null;
    } catch (error) {
      console.error('Failed to get playback status:', error);
      return null;
    }
  }

  public async getCurrentTrack(groupId: string): Promise<SonosTrack | null> {
    try {
      const response = await this.makeAuthenticatedRequest(`/groups/${groupId}/playbackMetadata`);

      if (response.ok) {
        const data = await response.json();
        return data.currentItem ? this.parseTrackData(data.currentItem) : null;
      }

      return null;
    } catch (error) {
      console.error('Failed to get current track:', error);
      return null;
    }
  }

  /**
   * Real-time polling
   */
  public startPolling(interval: number = 5000): void {
    if (this.polling) {
      this.stopPolling();
    }

    this.polling = true;
    this.pollInterval = setInterval(async () => {
      try {
        if (this.household) {
          await this.getHouseholdDetails(this.household.id);
          this.emit('devicesUpdated', Array.from(this.devices.values()));
          this.emit('groupsUpdated', Array.from(this.groups.values()));
        }
      } catch (error) {
        console.warn('Polling error:', error);
      }
    }, interval);
  }

  public stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.polling = false;
  }

  // Helper methods
  private async makeAuthenticatedRequest(endpoint: string, options: RequestInit = {}): Promise<Response> {
    if (!this.session) {
      throw new Error('Not authenticated');
    }

    return fetch(`${this.SONOS_API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.session.accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  }

  private parsePlayerData(playerData: any): SonosDevice {
    return {
      id: playerData.id,
      name: playerData.name,
      roomName: playerData.roomName || playerData.name,
      deviceType: this.getDeviceType(playerData.deviceIds?.[0] || ''),
      model: playerData.deviceIds?.[0] || 'Unknown',
      softwareVersion: playerData.softwareVersion || '',
      serialNumber: playerData.serialNumber || '',
      macAddress: playerData.macAddress || '',
      ipAddress: playerData.networkInfo?.ipAddress || '',
      capabilities: this.parseCapabilities(playerData.capabilities || {}),
      isGroupCoordinator: false,
      volume: 50,
      muted: false,
      online: playerData.websocketUrl !== undefined,
      lastSeen: new Date(),
      wifiSignalStrength: playerData.networkInfo?.wifiSignalStrength || 0,
    };
  }

  private parseGroupData(groupData: any): SonosGroup {
    return {
      id: groupData.id,
      name: groupData.name,
      coordinatorId: groupData.coordinatorId,
      playerIds: groupData.playerIds || [],
      playbackState: groupData.playbackState || 'PLAYBACK_STATE_STOPPED',
      muted: false,
      volume: 50,
      settings: {
        crossfade: false,
        shuffle: false,
        repeat: false,
        repeatOne: false,
      },
    };
  }

  private parseCapabilities(capabilities: any): SonosCapabilities {
    return {
      audioClip: capabilities.includes?.('AUDIO_CLIP') || false,
      audioFormats: capabilities.audioFormats || ['mp3', 'flac'],
      crossfade: capabilities.includes?.('CROSSFADE') || false,
      fixedVolume: capabilities.includes?.('FIXED_VOLUME') || false,
      htSaturation: capabilities.includes?.('HT_SATURATION') || false,
      playback: capabilities.includes?.('PLAYBACK') || true,
      playbackArchive: capabilities.includes?.('PLAYBACK_ARCHIVE') || false,
      playbackMetadata: capabilities.includes?.('PLAYBACK_METADATA') || true,
      trueplay: capabilities.includes?.('TRUEPLAY') || false,
      voiceControl: capabilities.includes?.('VOICE_CONTROL') || false,
      airPlay: capabilities.includes?.('AIRPLAY') || false,
      lineIn: capabilities.includes?.('LINE_IN') || false,
      microphone: capabilities.includes?.('MICROPHONE') || false,
      bassExtension: capabilities.includes?.('BASS_EXTENSION') || false,
      nightMode: capabilities.includes?.('NIGHT_MODE') || false,
      speechEnhancement: capabilities.includes?.('SPEECH_ENHANCEMENT') || false,
    };
  }

  private parsePlaybackState(data: any): SonosPlaybackState {
    return {
      playbackState: data.playbackState || 'PLAYBACK_STATE_STOPPED',
      positionMillis: data.positionMillis || 0,
      playModes: {
        crossfade: data.playModes?.crossfade || false,
        repeat: data.playModes?.repeat || false,
        repeatOne: data.playModes?.repeatOne || false,
        shuffle: data.playModes?.shuffle || false,
      },
      availablePlaybackActions: data.availablePlaybackActions || [],
      queueVersion: data.queueVersion || '',
      itemId: data.itemId,
    };
  }

  private parseTrackData(trackData: any): SonosTrack {
    return {
      id: trackData.track?.id || '',
      name: trackData.track?.name || 'Unknown Track',
      artist: trackData.track?.artist?.name || 'Unknown Artist',
      album: trackData.track?.album?.name || 'Unknown Album',
      albumArtUri: trackData.track?.imageUrl,
      durationMillis: trackData.track?.durationMillis || 0,
      explicit: trackData.track?.explicit || false,
      service: {
        name: trackData.track?.service?.name || 'Unknown',
        id: trackData.track?.service?.id || '',
        objectId: trackData.track?.service?.objectId || '',
      },
      imageUrl: trackData.track?.imageUrl,
      tags: {
        canAddToFavorites: trackData.track?.tags?.includes('CAN_ADD_TO_FAVORITES'),
        canSkip: trackData.track?.tags?.includes('CAN_SKIP'),
      },
    };
  }

  private parsePlaylistData(playlistData: any): SonosPlaylist {
    return {
      id: playlistData.id,
      name: playlistData.name,
      description: playlistData.description,
      imageUrl: playlistData.imageUrl,
      trackCount: playlistData.trackCount || 0,
      owner: playlistData.owner || 'Unknown',
      type: playlistData.type || 'USER_PLAYLIST',
      service: {
        name: playlistData.service?.name || 'Sonos',
        id: playlistData.service?.id || '',
      },
    };
  }

  private parseFavoriteData(favoriteData: any): SonosFavorite {
    return {
      id: favoriteData.id,
      name: favoriteData.name,
      description: favoriteData.description,
      imageUrl: favoriteData.imageUrl,
      type: favoriteData.type || 'TRACK',
      service: {
        name: favoriteData.service?.name || 'Unknown',
        id: favoriteData.service?.id || '',
        objectId: favoriteData.service?.objectId || '',
      },
    };
  }

  private getDeviceType(deviceId: string): SonosDevice['deviceType'] {
    const id = deviceId.toLowerCase();
    if (id.includes('soundbar') || id.includes('beam') || id.includes('playbar')) return 'soundbar';
    if (id.includes('sub')) return 'subwoofer';
    if (id.includes('surround')) return 'surround';
    if (id.includes('bridge')) return 'bridge';
    return 'speaker';
  }

  // Cache management
  private async saveCachedData(): Promise<void> {
    try {
      const data = {
        session: this.session,
        household: this.household,
        devices: Array.from(this.devices.values()),
        groups: Array.from(this.groups.values()),
        playlists: Array.from(this.playlists.values()),
        favorites: this.favorites,
        isInitialized: this.isInitialized,
      };
      await AsyncStorage.setItem('sonos_data', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save Sonos data:', error);
    }
  }

  private async loadCachedData(): Promise<void> {
    try {
      const cached = await AsyncStorage.getItem('sonos_data');
      if (cached) {
        const data = JSON.parse(cached);
        
        this.session = data.session;
        this.household = data.household;
        this.isInitialized = data.isInitialized || false;
        this.favorites = data.favorites || [];
        
        data.devices?.forEach((device: SonosDevice) => {
          this.devices.set(device.id, device);
        });
        
        data.groups?.forEach((group: SonosGroup) => {
          this.groups.set(group.id, group);
        });
        
        data.playlists?.forEach((playlist: SonosPlaylist) => {
          this.playlists.set(playlist.id, playlist);
        });
      }
    } catch (error) {
      console.error('Failed to load Sonos data:', error);
    }
  }

  // Getters
  public isAuthenticated(): boolean {
    return this.isInitialized && !!this.session;
  }

  public getDevices(): SonosDevice[] {
    return Array.from(this.devices.values());
  }

  public getDevice(deviceId: string): SonosDevice | undefined {
    return this.devices.get(deviceId);
  }

  public getGroups(): SonosGroup[] {
    return Array.from(this.groups.values());
  }

  public getGroup(groupId: string): SonosGroup | undefined {
    return this.groups.get(groupId);
  }

  public getHousehold(): SonosHousehold | null {
    return this.household;
  }

  public getFavoritesList(): SonosFavorite[] {
    return this.favorites;
  }

  public getPlaylistsList(): SonosPlaylist[] {
    return Array.from(this.playlists.values());
  }

  public isPolling(): boolean {
    return this.polling;
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    this.stopPolling();
    this.devices.clear();
    this.groups.clear();
    this.playlists.clear();
    this.subscriptions.clear();
    this.favorites = [];
    this.session = null;
    this.household = null;
    this.isInitialized = false;
    this.removeAllListeners();
  }
}

// Export singleton instance
export const sonosService = new SonosService();
export default sonosService;