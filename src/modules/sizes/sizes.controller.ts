import { Controller,Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { SizesService } from './sizes.service.js';
@ApiTags('Sizes') @Controller('sizes')
export class SizesController {
  constructor(private readonly sizes:SizesService){}
  @Public() @Get() list(){return this.sizes.active();}
}
