import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { PickupLocationsService } from './pickup-locations.service.js';
@ApiTags('Pickup Locations') @Controller('pickup-locations')
export class PickupLocationsController {
  constructor(private readonly pickups:PickupLocationsService){}
  @Public() @Get() locations(){return this.pickups.active();}
}
