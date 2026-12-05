<?php

namespace App\Enums\Economy;

enum TransactionType: string
{
    case Mint = 'mint';
    case Burn = 'burn';
    case Transfer = 'transfer';
    case Wage = 'wage';
    case Purchase = 'purchase';
    case Sale = 'sale';
    case Fee = 'fee';
    case Tax = 'tax';
    case Fine = 'fine';
    case StarterGrant = 'starter_grant';
    case AdminAdjustment = 'admin_adjustment';
    case FactionFounding = 'faction_founding';
    case TreasuryDeposit = 'treasury_deposit';
    case TreasuryWithdrawal = 'treasury_withdrawal';
    case BusinessFounding = 'business_founding';
    case BusinessDeposit = 'business_deposit';
    case BusinessWithdrawal = 'business_withdrawal';
    case ConflictDeclaration = 'conflict_declaration';
    case TroopRecruitment = 'troop_recruitment';
    case DistrictIncome = 'district_income';
    case PropertyPurchase = 'property_purchase';
    case CrimeProceeds = 'crime_proceeds';
    case Bail = 'bail';
    case WarPlunder = 'war_plunder';
    case WarReward = 'war_reward';
    case WarStake = 'war_stake';
}